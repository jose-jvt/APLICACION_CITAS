from django.contrib import admin
from .models import CustomUser, Appointment

@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'display_role', 'display_company')
    
    @admin.display(description='Rol')
    def display_role(self, obj):
        return dict(CustomUser.Role.choices).get(obj.role, obj.role)

    @admin.display(description='Empresa')
    def display_company(self, obj):
        return obj.company
    search_fields = ('email', 'first_name', 'last_name')
    list_filter = ()

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ('servicio', 'cliente', 'empleado', 'fecha_hora_inicio', 'estado')
    list_filter = ('estado', 'fecha_hora_inicio', 'servicio')
    search_fields = ('cliente__email', 'servicio__name', 'empleado__email')
