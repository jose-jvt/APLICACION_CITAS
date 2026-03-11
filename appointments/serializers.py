from rest_framework import serializers
from django.db.models import Q
from .models import CustomUser, Appointment
from business.models import Company, Service, BusinessHour
from business.serializers import CompanySerializer, ServiceSerializer

class CustomUserSerializer(serializers.ModelSerializer):
    company_details = CompanySerializer(source='company', read_only=True)
    is_company = serializers.BooleanField(write_only=True, required=False)
    is_client = serializers.BooleanField(write_only=True, required=False)
    company_name = serializers.CharField(write_only=True, required=False)
    
    class Meta:
        model = CustomUser
        fields = [
            'id', 'email', 'first_name', 'last_name', 'telefono', 
            'role', 'company', 'company_details', 'is_company', 'is_client', 'company_name', 'password'
        ]
        extra_kwargs = {'password': {'write_only': True}}

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        # Add boolean helpers for frontend backward compatibility
        ret['is_company'] = instance.role in [CustomUser.Role.ADMIN, CustomUser.Role.WORKER]
        ret['is_client'] = instance.role == CustomUser.Role.CLIENT
        
        # Determine the effective company for representation
        company = instance.company
        
        # Flatten company settings for backward compatibility
        if company:
            ret['calendar_interval'] = company.calendar_interval
            ret['allow_concurrent_appointments'] = company.allow_concurrent_appointments
            ret['work_start'] = company.work_start
            ret['work_end'] = company.work_end
            ret['working_days'] = company.working_days
            ret['horarios'] = company.horarios.all().values('id', 'dia', 'hora_inicio', 'hora_fin')
        
        return ret

    def update(self, instance, validated_data):
        # Handle nested company updates if provided directly or flattened
        company_data = {}
        for field in ['calendar_interval', 'allow_concurrent_appointments', 'work_start', 'work_end', 'working_days']:
            if field in validated_data:
                company_data[field] = validated_data.pop(field)
        
        if company_data and instance.company:
            for attr, value in company_data.items():
                setattr(instance.company, attr, value)
            instance.company.save()
            
        return super().update(instance, validated_data)

    def create(self, validated_data):
        is_company = validated_data.pop('is_company', False)
        is_client = validated_data.pop('is_client', True)
        company_name = validated_data.pop('company_name', None)
        
        # Determine role
        role = CustomUser.Role.CLIENT
        if is_company:
            role = CustomUser.Role.ADMIN
        
        company = None
        if role == CustomUser.Role.ADMIN:
            # Create a company automatically
            from business.models import Company
            company = Company.objects.create(
                name=company_name or validated_data.get('first_name', 'Mi Empresa'),
                email=validated_data.get('email')
            )

        if role == CustomUser.Role.ADMIN:
            from business.models import Manager
            user = Manager.objects.create_user(
                email=validated_data['email'],
                password=validated_data['password'],
                first_name=validated_data.get('first_name', ''),
                last_name=validated_data.get('last_name', ''),
                telefono=validated_data.get('telefono', ''),
                username=validated_data['email'],
                company=company
            )
        else:
            user = CustomUser.objects.create_user(
                email=validated_data['email'],
                password=validated_data['password'],
                first_name=validated_data.get('first_name', ''),
                last_name=validated_data.get('last_name', ''),
                telefono=validated_data.get('telefono', ''),
                username=validated_data['email']
            )

        return user

class AppointmentSerializer(serializers.ModelSerializer):
    cliente_detalles = CustomUserSerializer(source='cliente', read_only=True)
    servicio_detalles = ServiceSerializer(source='servicio', read_only=True)
    empleado_detalles = CustomUserSerializer(source='empleado', read_only=True)
    
    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['cliente', 'estado']

    def validate(self, data):
        servicio = data.get('servicio')
        fecha_inicio = data.get('fecha_hora_inicio')
        fecha_fin = data.get('fecha_hora_fin')

        if not servicio or not fecha_inicio or not fecha_fin:
            return data

        empresa = servicio.company
        
        # 1. Validate against BusinessHour tramos
        py_weekday = fecha_inicio.weekday()
        bh_day = (py_weekday + 1) % 7
        
        horarios = BusinessHour.objects.filter(company=empresa, dia=bh_day)
        
        if not horarios.exists():
            raise serializers.ValidationError(
                f"La empresa no tiene horario configurado para el {fecha_inicio.strftime('%A')}."
            )
        
        appt_start_time = fecha_inicio.time()
        appt_end_time = fecha_fin.time()
        
        is_within_hours = False
        for h in horarios:
            if appt_start_time >= h.hora_inicio and appt_end_time <= h.hora_fin:
                is_within_hours = True
                break
        
        if not is_within_hours:
            raise serializers.ValidationError(
                "La cita está fuera del horario laboral de la empresa para este día."
            )

        # 2. Validate concurrency
        if not empresa.allow_concurrent_appointments:
            overlapping_appointments = Appointment.objects.filter(
                servicio__company=empresa,
                estado__in=['PENDING', 'CONFIRMED']
            ).filter(
                Q(fecha_hora_inicio__lt=fecha_fin) & Q(fecha_hora_fin__gt=fecha_inicio)
            )

            if self.instance:
                overlapping_appointments = overlapping_appointments.exclude(pk=self.instance.pk)

            if overlapping_appointments.exists():
                raise serializers.ValidationError(
                    "Esta empresa no permite citas simultáneas y ya tiene una reserva en este horario."
                )

        return data

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['cliente'] = user
        return super().create(validated_data)
