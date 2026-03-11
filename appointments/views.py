from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action
from django.db.models import Q
from .models import CustomUser, Appointment
from .serializers import CustomUserSerializer, AppointmentSerializer
from business.models import BusinessHour

class UserViewSet(viewsets.ModelViewSet):
    queryset = CustomUser.objects.all()
    serializer_class = CustomUserSerializer
    
    def get_permissions(self):
        if self.action == 'create':
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    @action(detail=False, methods=['GET', 'PATCH'], permission_classes=[permissions.IsAuthenticated])
    def me(self, request):
        user = request.user
        if request.method == 'PATCH':
            serializer = self.get_serializer(user, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)
        
        serializer = self.get_serializer(user)
        return Response(serializer.data)

    @action(detail=False, methods=['GET'])
    def companies(self, request):
        # We also need a way to list companies for the client.
        # But this might be better in business/views.py.
        # For now, I'll keep it or redirect.
        from business.models import Company
        from business.serializers import CompanySerializer
        companies = Company.objects.all()
        serializer = CompanySerializer(companies, many=True)
        return Response(serializer.data)

class AppointmentViewSet(viewsets.ModelViewSet):
    queryset = Appointment.objects.all()
    serializer_class = AppointmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == CustomUser.Role.CLIENT:
            return Appointment.objects.filter(cliente=user)
        
        company = user.company
        if company:
            # Admins/Workers see their company's appointments
            return Appointment.objects.filter(servicio__company=company)
        return Appointment.objects.none()

    @action(detail=False, methods=['GET'])
    def unavailable_times(self, request):
        empresa_id = request.query_params.get('empresa')
        date_str = request.query_params.get('date')
        
        if not empresa_id or not date_str:
            return Response({"detail": "empresa and date are required"}, status=400)
            
        appointments = Appointment.objects.filter(
            servicio__company_id=empresa_id,
            fecha_hora_inicio__date=date_str,
            estado__in=['PENDING', 'CONFIRMED']
        )
        
        from business.models import Company
        empresa = Company.objects.get(id=empresa_id)
        
        # If concurrency is allowed, we don't block times
        if empresa.allow_concurrent_appointments:
            return Response([])

        unavailable = []
        for apt in appointments:
            unavailable.append({
                'start': apt.fecha_hora_inicio.strftime('%H:%M'),
                'end': apt.fecha_hora_fin.strftime('%H:%M'),
                'appointment_id': apt.id,
                'client_name': apt.cliente.first_name if apt.cliente else "Anónimo"
            })
            
        return Response(unavailable)
