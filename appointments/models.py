from django.db import models
from django.contrib.auth.models import AbstractUser

class CustomUser(AbstractUser):
    email = models.EmailField(unique=True)
    telefono = models.CharField(max_length=20, blank=True, null=True)
    is_client = models.BooleanField(default=True)
    is_company = models.BooleanField(default=False)
    allow_concurrent_appointments = models.BooleanField(default=False)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    def __str__(self):
        return self.email

class Service(models.Model):
    empresa = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='services_offered')
    nombre = models.CharField(max_length=100)
    descripcion = models.TextField(blank=True, null=True)
    duracion_minutos = models.IntegerField(default=45)
    precio = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    def __str__(self):
        return f"{self.nombre} ({self.empresa.first_name})"

class Appointment(models.Model):
    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pendiente'
        CONFIRMED = 'CONFIRMED', 'Confirmada'
        CANCELLED = 'CANCELLED', 'Cancelada'
        COMPLETED = 'COMPLETED', 'Completada'

    cliente = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='appointments_booked')
    servicio = models.ForeignKey(Service, on_delete=models.CASCADE, related_name='appointments')
    fecha_hora_inicio = models.DateTimeField()
    fecha_hora_fin = models.DateTimeField()
    estado = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    notas_cliente = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.servicio.nombre} para {self.cliente.email} el {self.fecha_hora_inicio.strftime('%Y-%m-%d %H:%M')}"
