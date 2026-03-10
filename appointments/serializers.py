from rest_framework import serializers
from django.db.models import Q
from .models import CustomUser, Service, Appointment

class CustomUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ['id', 'email', 'first_name', 'last_name', 'telefono', 'is_client', 'is_company', 'allow_concurrent_appointments', 'password']
        extra_kwargs = {'password': {'write_only': True}}
        
    def create(self, validated_data):
        user = CustomUser.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            telefono=validated_data.get('telefono', ''),
            is_company=validated_data.get('is_company', False),
            is_client=validated_data.get('is_client', True),
            allow_concurrent_appointments=validated_data.get('allow_concurrent_appointments', False),
            username=validated_data['email'] # username is required by AbstractUser but we use email
        )
        return user

class _CompanyDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ['id', 'first_name', 'last_name', 'email']

class ServiceSerializer(serializers.ModelSerializer):
    empresa_detalles = _CompanyDetailsSerializer(source='empresa', read_only=True)

    class Meta:
        model = Service
        fields = '__all__'
        read_only_fields = ['empresa']

    def create(self, validated_data):
        # Automatically set the company to the logged-in user if they are a company
        user = self.context['request'].user
        validated_data['empresa'] = user
        return super().create(validated_data)

class AppointmentSerializer(serializers.ModelSerializer):
    cliente_detalles = CustomUserSerializer(source='cliente', read_only=True)
    servicio_detalles = ServiceSerializer(source='servicio', read_only=True)
    
    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['cliente', 'estado'] # cliente is auto-assigned from request.user

    def validate(self, data):
        """
        Check that the appointment does not overlap with an existing one
        if the company does not allow concurrent appointments.
        """
        servicio = data.get('servicio')
        fecha_inicio = data.get('fecha_hora_inicio')
        fecha_fin = data.get('fecha_hora_fin')

        # We need all 3 to validate
        if not servicio or not fecha_inicio or not fecha_fin:
            return data

        empresa = servicio.empresa
        if not empresa.allow_concurrent_appointments:
            # Check for any overlapping appointments for this company
            # Overlap condition:
            # (NewStart < OldEnd) AND (NewEnd > OldStart)
            overlapping_appointments = Appointment.objects.filter(
                servicio__empresa=empresa,
                estado__in=['PENDING', 'CONFIRMED']
            ).filter(
                Q(fecha_hora_inicio__lt=fecha_fin) & Q(fecha_hora_fin__gt=fecha_inicio)
            )

            # If this is an update, exclude the current appointment from the check
            if self.instance:
                overlapping_appointments = overlapping_appointments.exclude(pk=self.instance.pk)

            if overlapping_appointments.exists():
                raise serializers.ValidationError(
                    "Esta empresa no permite citas simultáneas y ya tiene una reserva en este horario."
                )

        return data

    def create(self, validated_data):
        # Automatically set the client to the logged-in user
        user = self.context['request'].user
        validated_data['cliente'] = user
        return super().create(validated_data)
