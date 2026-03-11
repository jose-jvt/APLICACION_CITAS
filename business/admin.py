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
    list_display = ('user', 'company')
    list_filter = ('company',)
    search_fields = ('user__email', 'company__name')

@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ('user', 'company', 'manager')
    list_filter = ('company', 'manager')
    search_fields = ('user__email', 'company__name', 'manager__user__first_name')
