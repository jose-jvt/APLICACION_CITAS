from rest_framework import serializers
from .models import Company, Service, BusinessHour, Manager, Employee

class BusinessHourSerializer(serializers.ModelSerializer):
    class Meta:
        model = BusinessHour
        fields = ['id', 'dia', 'hora_inicio', 'hora_fin']

class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ['id', 'name', 'description', 'duration_minutes', 'price']

class CompanySerializer(serializers.ModelSerializer):
    horarios = BusinessHourSerializer(many=True, read_only=True)
    services = ServiceSerializer(many=True, read_only=True)

    class Meta:
        model = Company
        fields = [
            'id', 'name', 'description', 'address', 'phone', 'email',
            'calendar_interval', 'allow_concurrent_appointments',
            'work_start', 'work_end', 'working_days', 'horarios', 'services'
        ]

class ManagerSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    
    class Meta:
        model = Manager
        fields = ['id', 'user', 'user_email', 'company']

class EmployeeSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    manager_name = serializers.CharField(source='manager.user.first_name', read_only=True)
    
    class Meta:
        model = Employee
        fields = ['id', 'user', 'user_email', 'company', 'manager', 'manager_name']
