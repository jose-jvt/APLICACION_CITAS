from rest_framework import viewsets, permissions
from .models import Company, Service, BusinessHour, Manager, Employee
from .serializers import (
    CompanySerializer, ServiceSerializer, BusinessHourSerializer,
    ManagerSerializer, EmployeeSerializer
)

class CompanyViewSet(viewsets.ModelViewSet):
    queryset = Company.objects.all()
    serializer_class = CompanySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Optimization: workers/admins only see their own company or list for selection
        return Company.objects.all()

class ServiceViewSet(viewsets.ModelViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = Service.objects.all()
        empresa_id = self.request.query_params.get('empresa')
        if empresa_id:
            queryset = queryset.filter(company_id=empresa_id)
        return queryset

    def perform_create(self, serializer):
        # If the user is a company admin, automatically assign their company
        if self.request.user.company:
            serializer.save(company=self.request.user.company)
        else:
            serializer.save()

class BusinessHourViewSet(viewsets.ModelViewSet):
    queryset = BusinessHour.objects.all()
    serializer_class = BusinessHourSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.company:
            return BusinessHour.objects.filter(company=user.company)
        return BusinessHour.objects.none()

    def perform_create(self, serializer):
        if self.request.user.company:
            serializer.save(company=self.request.user.company)

class ManagerViewSet(viewsets.ModelViewSet):
    queryset = Manager.objects.all()
    serializer_class = ManagerSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.company:
            return Manager.objects.filter(company=user.company)
        return Manager.objects.none()

class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.all()
    serializer_class = EmployeeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.company:
            return Employee.objects.filter(company=user.company)
        return Employee.objects.none()
