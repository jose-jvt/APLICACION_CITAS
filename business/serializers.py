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
    class Meta:
        model = Manager
        fields = ['id', 'email', 'first_name', 'last_name', 'telefono', 'empresa', 'password']
        extra_kwargs = {'password': {'write_only': True}}

    def create(self, validated_data):
        return Manager.objects.create_user(**validated_data)

class EmployeeSerializer(serializers.ModelSerializer):
    responsable_name = serializers.CharField(source='responsable.first_name', read_only=True)
    
    class Meta:
        model = Employee
        fields = ['id', 'email', 'first_name', 'last_name', 'telefono', 'empresa', 'responsable', 'responsable_name', 'password']
        extra_kwargs = {'password': {'write_only': True}}

    def create(self, validated_data):
        return Employee.objects.create_user(**validated_data)
