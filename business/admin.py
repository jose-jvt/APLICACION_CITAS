from django.contrib import admin
from .models import Company, Service, BusinessHour, Manager, Employee

@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'phone')
    search_fields = ('name', 'email')

@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ('name', 'company', 'duration_minutes', 'price')
    list_filter = ('company',)
    search_fields = ('name', 'company__name')

@admin.register(BusinessHour)
class BusinessHourAdmin(admin.ModelAdmin):
    list_display = ('company', 'dia', 'hora_inicio', 'hora_fin')
    list_filter = ('company', 'dia')

@admin.register(Manager)
class ManagerAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'empresa')
    search_fields = ('email', 'first_name', 'last_name', 'empresa__name')
    list_filter = ('empresa',)

@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'empresa', 'responsable')
    search_fields = ('email', 'first_name', 'last_name', 'empresa__name', 'responsable__first_name')
    list_filter = ('empresa', 'responsable')
