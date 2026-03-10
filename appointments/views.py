from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from django.contrib.auth import get_user_model
from .models import Service, Appointment
from .serializers import CustomUserSerializer, ServiceSerializer, AppointmentSerializer
from django.utils.dateparse import parse_date
import datetime

CustomUser = get_user_model()

class UserViewSet(viewsets.ModelViewSet):
    queryset = CustomUser.objects.all()
    serializer_class = CustomUserSerializer
    
    def get_permissions(self):
        if self.action == 'create':
            permission_classes = [permissions.AllowAny]
        elif self.action in ['me', 'companies']:
            permission_classes = [permissions.IsAuthenticated]
        else:
            permission_classes = [permissions.IsAdminUser]
        return [permission() for permission in permission_classes]

    @action(detail=False, methods=['get'])
    def me(self, request):
        serializer = self.get_serializer(request.user)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def companies(self, request):
        # Return all users who are marked as companies
        companies = CustomUser.objects.filter(is_company=True)
        serializer = self.get_serializer(companies, many=True)
        return Response(serializer.data)

class ServiceViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceSerializer
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            permission_classes = [permissions.AllowAny]
        else:
            permission_classes = [permissions.IsAuthenticated] # Custom logic applied in create
        return [permission() for permission in permission_classes]

    def get_queryset(self):
        queryset = Service.objects.all()
        empresa_id = self.request.query_params.get('empresa', None)
        if empresa_id is not None:
            queryset = queryset.filter(empresa__id=empresa_id)
        return queryset

class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return Appointment.objects.all().order_by('fecha_hora_inicio')
        elif getattr(user, 'is_company', False):
            # Companies see appointments booked for their services
            return Appointment.objects.filter(servicio__empresa=user).order_by('fecha_hora_inicio')
        else:
            # Clients see appointments they booked
            return Appointment.objects.filter(cliente=user).order_by('fecha_hora_inicio')

    def perform_create(self, serializer):
        serializer.save()

    @action(detail=False, methods=['get'])
    def unavailable_times(self, request):
        """
        Returns a list of taken time slots for a specific date, company, and service duration.
        Query params: empresa (id), date (YYYY-MM-DD), service (id)
        """
        empresa_id = request.query_params.get('empresa')
        date_str = request.query_params.get('date')
        
        if not empresa_id or not date_str:
            return Response({"error": "Missing parameters"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            empresa = CustomUser.objects.get(id=empresa_id)
            if not getattr(empresa, 'is_company', False):
                return Response({"error": "User is not a company"}, status=status.HTTP_400_BAD_REQUEST)
        except CustomUser.DoesNotExist:
            return Response({"error": "Company not found"}, status=status.HTTP_404_NOT_FOUND)

        # If the company allows concurrent appointments, no times are ever 'unavailable' due to overlap
        if getattr(empresa, 'allow_concurrent_appointments', False):
            return Response([])

        target_date = parse_date(date_str)
        if not target_date:
            return Response({"error": "Invalid date format"}, status=status.HTTP_400_BAD_REQUEST)

        # Get all appointments for this company on the target date
        appointments = Appointment.objects.filter(
            servicio__empresa=empresa,
            fecha_hora_inicio__date=target_date,
            estado__in=['PENDING', 'CONFIRMED']
        )

        unavailable = []
        for appt in appointments:
            # We return the exact time of the appointment as a simple string HH:MM
            # The frontend can use this to disable the slots
            unavailable.append({
                "start": appt.fecha_hora_inicio.strftime('%H:%M'),
                "end": appt.fecha_hora_fin.strftime('%H:%M')
            })

        return Response(unavailable)

