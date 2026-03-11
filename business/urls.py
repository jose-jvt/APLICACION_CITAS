from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CompanyViewSet, ServiceViewSet, BusinessHourViewSet,
    ManagerViewSet, EmployeeViewSet
)

router = DefaultRouter()
router.register('empresas', CompanyViewSet)
router.register('servicios', ServiceViewSet)
router.register('horarios-empresa', BusinessHourViewSet)
router.register('managers', ManagerViewSet)
router.register('employees', EmployeeViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
