from django.db import models
from django.contrib.auth.models import AbstractUser

class CustomUser(AbstractUser):
    class Role(models.TextChoices):
        CLIENT = 'CLIENT', 'Cliente'
        ADMIN = 'ADMIN', 'Administrador de Empresa'
        WORKER = 'WORKER', 'Trabajador'

    email = models.EmailField(unique=True)
    telefono = models.CharField(max_length=20, blank=True, null=True)
    
    @property
    def role(self):
        """Returns the user role based on their subclass/link."""
        if hasattr(self, 'manager'):
            return self.Role.ADMIN
        if hasattr(self, 'employee'):
            return self.Role.WORKER
        return self.Role.CLIENT

    @property
    def company(self):
        """Returns the associated company through the manager or employee subclass."""
        if hasattr(self, 'manager'):
            return self.manager.empresa
        if hasattr(self, 'employee'):
            return self.employee.empresa
        return None
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']
    
    def __str__(self):
        role_label = dict(self.Role.choices).get(self.role, self.role)
        return f"{self.email} ({role_label})"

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
