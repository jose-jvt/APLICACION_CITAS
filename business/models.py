from django.db import models

class Company(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    address = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    
    # Schedule configuration
    calendar_interval = models.IntegerField(default=30)
    allow_concurrent_appointments = models.BooleanField(default=False)
    work_start = models.TimeField(default="09:00")
    work_end = models.TimeField(default="18:00")
    working_days = models.CharField(max_length=50, default="1,2,3,4,5")

    def __str__(self):
        return self.name

class Service(models.Model):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='services')
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, null=True)
    duration_minutes = models.IntegerField(default=45)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    def __str__(self):
        return f"{self.name} ({self.company.name})"

class BusinessHour(models.Model):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='horarios')
    dia = models.IntegerField() # 0=Sun, 1=Mon, ..., 6=Sat
    hora_inicio = models.TimeField()
    hora_fin = models.TimeField()

    class Meta:
        ordering = ['dia', 'hora_inicio']

    def __str__(self):
        return f"{self.company.name} - Día {self.dia}: {self.hora_inicio}-{self.hora_fin}"

class Manager(models.Model):
    user = models.OneToOneField('appointments.CustomUser', on_delete=models.CASCADE, related_name='manager_profile')
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='managers')
    
    def __str__(self):
        return f"Jefe: {self.user.first_name} ({self.company.name})"

class Employee(models.Model):
    user = models.OneToOneField('appointments.CustomUser', on_delete=models.CASCADE, related_name='employee_profile')
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='employees')
    manager = models.ForeignKey(Manager, on_delete=models.SET_NULL, null=True, blank=True, related_name='subordinates')
    
    def __str__(self):
        return f"Trabajador: {self.user.first_name} ({self.company.name})"
