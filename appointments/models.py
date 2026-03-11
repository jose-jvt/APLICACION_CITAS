from django.db import models
from django.contrib.auth.models import AbstractUser

class CustomUser(AbstractUser):
    class Role(models.TextChoices):
        CLIENT = 'CLIENT', 'Cliente'
        ADMIN = 'ADMIN', 'Administrador de Empresa'
        WORKER = 'WORKER', 'Trabajador'

    email = models.EmailField(unique=True)
    telefono = models.CharField(max_length=20, blank=True, null=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CLIENT)
    
    # Association with a company (for ADMIN and WORKER)
    company = models.ForeignKey('business.Company', on_delete=models.SET_NULL, null=True, blank=True, related_name='users')
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    def __str__(self):
        return f"{self.email} ({self.get_role_display()})"

class Appointment(models.Model):
    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pendiente'
        CONFIRMED = 'CONFIRMED', 'Confirmada'
        CANCELLED = 'CANCELLED', 'Cancelada'
        COMPLETED = 'COMPLETED', 'Completada'

    cliente = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='appointments_booked')
    servicio = models.ForeignKey('business.Service', on_delete=models.CASCADE, related_name='appointments')
    empleado = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True, related_name='appointments_assigned')
    fecha_hora_inicio = models.DateTimeField()
    fecha_hora_fin = models.DateTimeField()
    estado = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    notas_cliente = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.servicio.name} para {self.cliente.email} el {self.fecha_hora_inicio.strftime('%Y-%m-%d %H:%M')}"
