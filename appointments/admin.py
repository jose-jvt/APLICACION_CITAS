from django.contrib import admin
from .models import CustomUser, Service, Appointment

@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'is_client', 'is_staff')
    search_fields = ('email', 'first_name', 'last_name')

@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'duracion_minutos', 'precio')
    search_fields = ('nombre',)

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ('servicio', 'cliente', 'fecha_hora_inicio', 'estado')
    list_filter = ('estado', 'fecha_hora_inicio', 'servicio')
    search_fields = ('cliente__email', 'servicio__nombre')
