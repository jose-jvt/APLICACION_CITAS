"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Calendar as CalendarIcon, LogOut, Plus, User, List, ChevronDown, X, Clock, Building2, Trash2, Edit } from "lucide-react";
import api from '@/lib/api';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';

const locales = {
  'es': es,
}

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
})

export default function DashboardPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [overlappingAppointments, setOverlappingAppointments] = useState<any[]>([]);
  const [isEditingAppointment, setIsEditingAppointment] = useState(false);
  const [editFormData, setEditFormData] = useState({ fecha: '', hora_inicio: '', hora_fin: '' });
  const [unavailableTimes, setUnavailableTimes] = useState<{start: string, end: string}[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(false);
  const [scheduleConflicts, setScheduleConflicts] = useState<any[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsFormData, setSettingsFormData] = useState({
    working_days: "1,2,3,4,5",
    work_start: "09:00",
    work_end: "18:00",
    calendar_interval: 30,
    allow_concurrent_appointments: false,
    horarios: [] as any[]
  });

  // Controlled state for react-big-calendar
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');

  const generateTimeSlots = () => {
    // For Dashboard/Edit, we use the userProfile's own settings.
    // For the specific day being viewed, we should ideally filter, but Calendar shows all slots.
    // Let's generate slots based on ALL possible working hours defined in 'horarios'
    // or fallback to work_start/work_end if no horarios are defined.
    
    const interval = userProfile?.calendar_interval || 30;
    const slots = new Set<string>();

    if (userProfile?.horarios && userProfile.horarios.length > 0) {
      // If we have specific horarios, we generate slots for all tramos
      userProfile.horarios.forEach((h: any) => {
        let current = new Date(`2000-01-01T${h.hora_inicio.substring(0, 5)}:00`);
        const endTime = new Date(`2000-01-01T${h.hora_fin.substring(0, 5)}:00`);
        while (current < endTime) {
          slots.add(format(current, 'HH:mm'));
          current = new Date(current.getTime() + interval * 60000);
        }
      });
    } else {
      // Fallback to legacy single range
      const start = userProfile?.work_start || "09:00";
      const end = userProfile?.work_end || "20:00";
      let current = new Date(`2000-01-01T${start.substring(0, 5)}:00`);
      const endTime = new Date(`2000-01-01T${end.substring(0, 5)}:00`);
      while (current < endTime) {
        slots.add(format(current, 'HH:mm'));
        current = new Date(current.getTime() + interval * 60000);
      }
    }
    
    return Array.from(slots).sort();
  };

  const timeSlots = generateTimeSlots();

  useEffect(() => {
    const checkAuthAndFetchData = async () => {
      try {
        const token = localStorage.getItem('access_token');
        if (!token) throw new Error("No token");
        
        // Fetch user profile ('me' endpoint)
        const userResponse = await api.get('users/me/');
        const profile = userResponse.data;
        setUserProfile(profile);
        setSettingsFormData({
          working_days: profile.working_days || "1,2,3,4,5",
          work_start: profile.work_start ? profile.work_start.substring(0, 5) : "09:00",
          work_end: profile.work_end ? profile.work_end.substring(0, 5) : "18:00",
          calendar_interval: profile.calendar_interval || 30,
          allow_concurrent_appointments: profile.allow_concurrent_appointments || false,
          horarios: profile.horarios || []
        });

        // Fetch appointments
        const apResponse = await api.get('appointments/');
        const fetchedAppointments = apResponse.data;
        setAppointments(fetchedAppointments);
        
        // Check for overlaps if user is a company that doesn't allow concurrency
        if (userResponse.data?.is_company && !userResponse.data?.allow_concurrent_appointments) {
          const overlaps = new Set<any>();
          for (let i = 0; i < fetchedAppointments.length; i++) {
            for (let j = i + 1; j < fetchedAppointments.length; j++) {
              const apt1 = fetchedAppointments[i];
              const apt2 = fetchedAppointments[j];
              
              const start1 = new Date(apt1.fecha_hora_inicio.replace('Z', ''));
              const end1 = new Date(apt1.fecha_hora_fin.replace('Z', ''));
              const start2 = new Date(apt2.fecha_hora_inicio.replace('Z', ''));
              const end2 = new Date(apt2.fecha_hora_fin.replace('Z', ''));
              
              if (start1 < end2 && start2 < end1) {
                overlaps.add(apt1);
                overlaps.add(apt2);
              }
            }
          }
          setOverlappingAppointments(Array.from(overlaps).sort((a, b) => 
            new Date(a.fecha_hora_inicio.replace('Z', '')).getTime() - new Date(b.fecha_hora_inicio.replace('Z', '')).getTime()
          ));
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Auth error", error);
        router.push('/login');
      }
    };
    
    checkAuthAndFetchData();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    router.push('/');
  };

  const handleDeleteAppointment = async (id: number) => {
    if (window.confirm('¿Estás seguro de que deseas eliminar esta cita? Esta acción no se puede deshacer.')) {
      try {
        await api.delete(`appointments/${id}/`);
        // Actualizar el estado local eliminando la cita
        const updatedAppointments = appointments.filter(apt => apt.id !== id);
        setAppointments(updatedAppointments);
        setSelectedAppointment(null);

        // Recalcular solapamientos si es empresa
        if (userProfile?.is_company && !userProfile?.allow_concurrent_appointments) {
          const overlaps = new Set<any>();
          for (let i = 0; i < updatedAppointments.length; i++) {
            for (let j = i + 1; j < updatedAppointments.length; j++) {
              const apt1 = updatedAppointments[i];
              const apt2 = updatedAppointments[j];
              
              const start1 = new Date(apt1.fecha_hora_inicio.replace('Z', ''));
              const end1 = new Date(apt1.fecha_hora_fin.replace('Z', ''));
              const start2 = new Date(apt2.fecha_hora_inicio.replace('Z', ''));
              const end2 = new Date(apt2.fecha_hora_fin.replace('Z', ''));
              
              if (start1 < end2 && start2 < end1) {
                overlaps.add(apt1);
                overlaps.add(apt2);
              }
            }
          }
          setOverlappingAppointments(Array.from(overlaps).sort((a, b) => 
            new Date(a.fecha_hora_inicio.replace('Z', '')).getTime() - new Date(b.fecha_hora_inicio.replace('Z', '')).getTime()
          ));
        }

      } catch (error) {
        console.error("Error al eliminar cita:", error);
        alert('Hubo un error al intentar eliminar la cita. Por favor, inténtalo de nuevo.');
      }
    }
  };

  // Fetch unavailable times when editing date changes
  useEffect(() => {
    if (!isEditingAppointment || !selectedAppointment || !editFormData.fecha) {
      setUnavailableTimes([]);
      return;
    }

    const fetchTimes = async () => {
      setIsLoadingTimes(true);
      try {
        const empresaId = selectedAppointment.servicio_detalles.empresa;
        const response = await api.get(`appointments/unavailable_times/?empresa=${empresaId}&date=${editFormData.fecha}`);
        // Filter out the current appointment from unavailable times since we are editing it
        const currentStart = format(new Date(selectedAppointment.fecha_hora_inicio.replace('Z', '')), 'HH:mm');
        const filteredTimes = response.data.filter((t: any) => t.start !== currentStart);
        setUnavailableTimes(filteredTimes);
      } catch (err) {
        console.error("Error fetching unavailable times", err);
      } finally {
        setIsLoadingTimes(false);
      }
    };

    fetchTimes();
  }, [isEditingAppointment, editFormData.fecha, selectedAppointment]);

  const isTimeSlotUnavailable = (timeStr: string) => {
    if (!selectedAppointment || unavailableTimes.length === 0) return false;

    const duration = selectedAppointment.servicio_detalles.duracion_minutos || 45;

    const [startH, startM] = timeStr.split(':').map(Number);
    const proposedStart = startH * 60 + startM;
    const proposedEnd = proposedStart + duration;

    for (const busy of unavailableTimes) {
      const [busyStartH, busyStartM] = busy.start.split(':').map(Number);
      const busyStart = busyStartH * 60 + busyStartM;
      
      const [busyEndH, busyEndM] = busy.end.split(':').map(Number);
      const busyEnd = busyEndH * 60 + busyEndM;

      if (proposedStart < busyEnd && proposedEnd > busyStart) {
        return true;
      }
    }
    return false;
  };

  const handleEditClick = () => {
    if (!selectedAppointment) return;
    const startObj = new Date(selectedAppointment.fecha_hora_inicio.replace('Z', ''));
    
    setEditFormData({
      fecha: format(startObj, 'yyyy-MM-dd'),
      hora_inicio: format(startObj, 'HH:mm'),
      hora_fin: format(new Date(selectedAppointment.fecha_hora_fin.replace('Z', '')), 'HH:mm')
    });
    setIsEditingAppointment(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedAppointment) return;
    try {
      const [hours, minutes] = editFormData.hora_inicio.split(':').map(Number);
      const startDateTimeObj = new Date(editFormData.fecha);
      startDateTimeObj.setHours(hours, minutes, 0, 0);

      const duration = selectedAppointment.servicio_detalles.duracion_minutos || 45;
      const endDateTimeObj = new Date(startDateTimeObj.getTime() + duration * 60000);

      const formatLocal = (d: Date) => {
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
      };

      const payload = {
        fecha_hora_inicio: formatLocal(startDateTimeObj),
        fecha_hora_fin: formatLocal(endDateTimeObj)
      };

      const response = await api.patch(`appointments/${selectedAppointment.id}/`, payload);

      // Actualizar state
      const updatedApt = response.data;
      const updatedAppointments = appointments.map(apt => 
        apt.id === updatedApt.id ? updatedApt : apt
      );
      
      setAppointments(updatedAppointments);
      setSelectedAppointment(updatedApt);
      setIsEditingAppointment(false);

      // Recalcular solapamientos
      if (userProfile?.is_company && !userProfile?.allow_concurrent_appointments) {
        const overlaps = new Set<any>();
        for (let i = 0; i < updatedAppointments.length; i++) {
          for (let j = i + 1; j < updatedAppointments.length; j++) {
            const apt1 = updatedAppointments[i];
            const apt2 = updatedAppointments[j];
            
            const start1 = new Date(apt1.fecha_hora_inicio.replace('Z', ''));
            const end1 = new Date(apt1.fecha_hora_fin.replace('Z', ''));
            const start2 = new Date(apt2.fecha_hora_inicio.replace('Z', ''));
            const end2 = new Date(apt2.fecha_hora_fin.replace('Z', ''));
            
            if (start1 < end2 && start2 < end1) {
              overlaps.add(apt1);
              overlaps.add(apt2);
            }
          }
        }
        setOverlappingAppointments(Array.from(overlaps).sort((a, b) => 
          new Date(a.fecha_hora_inicio.replace('Z', '')).getTime() - new Date(b.fecha_hora_inicio.replace('Z', '')).getTime()
        ));
      }

    } catch (error) {
      console.error("Error al editar cita", error);
      alert("Hubo un error al guardar los cambios.");
    }
  };

  const handleSaveSettings = async () => {
    try {
      // Save basic settings
      const response = await api.patch('users/me/', {
        calendar_interval: settingsFormData.calendar_interval,
        allow_concurrent_appointments: settingsFormData.allow_concurrent_appointments,
      });

      // Save horarios: this is tricky. We'll delete all current ones and recreate.
      // Or we can compare. For simplicity, since it's a small set, we can have a dedicated endpoint or handle it here.
      // Let's assume we want to update the whole set. I'll add a helper in the backend if needed, 
      // but for now I'll just do it tramo by tramo or bulk if I had an endpoint.
      // Since I don't have bulk, I'll delete existing ones and create new ones.
      
      // Get current IDs to delete
      const currentHorarios = userProfile.horarios || [];
      for (const h of currentHorarios) {
        await api.delete(`horarios-empresa/${h.id}/`);
      }

      // Create new ones
      for (const h of settingsFormData.horarios) {
        await api.post('horarios-empresa/', {
          dia: h.dia,
          hora_inicio: h.hora_inicio,
          hora_fin: h.hora_fin
        });
      }

      setUserProfile({ ...response.data, horarios: settingsFormData.horarios });
      setIsSettingsOpen(false);
      window.location.reload(); 
    } catch (error) {
      console.error("Error saving settings", error);
      alert("Hubo un error al guardar la configuración.");
    }
  };

  const addHorario = (dia: number) => {
    const newHorario = { dia, hora_inicio: "09:00", hora_fin: "14:00" };
    setSettingsFormData({
      ...settingsFormData,
      horarios: [...settingsFormData.horarios, newHorario]
    });
  };

  const removeHorario = (index: number) => {
    const newHorarios = [...settingsFormData.horarios];
    newHorarios.splice(index, 1);
    setSettingsFormData({ ...settingsFormData, horarios: newHorarios });
  };

  const updateHorario = (index: number, field: string, value: any) => {
    const newHorarios = [...settingsFormData.horarios];
    newHorarios[index] = { ...newHorarios[index], [field]: value };
    setSettingsFormData({ ...settingsFormData, horarios: newHorarios });
  };

  const toggleWorkingDay = (day: string) => {
    const days = settingsFormData.working_days.split(',').filter(d => d !== "");
    if (days.includes(day)) {
      setSettingsFormData({ ...settingsFormData, working_days: days.filter(d => d !== day).join(',') });
    } else {
      setSettingsFormData({ ...settingsFormData, working_days: [...days, day].sort().join(',') });
    }
  };

  // Adapter to transform our API responses into react-big-calendar events
  // We strip the trailing 'Z' if present so the browser parses it as local time instead of converting from UTC
  const calendarEvents = appointments.map(apt => {
    const rawStart = apt.fecha_hora_inicio.endsWith('Z') ? apt.fecha_hora_inicio.slice(0, -1) : apt.fecha_hora_inicio;
    const rawEnd = apt.fecha_hora_fin.endsWith('Z') ? apt.fecha_hora_fin.slice(0, -1) : apt.fecha_hora_fin;
    
    const start = new Date(rawStart);
    const end = new Date(rawEnd);
    
    // Format the time as HH:mm - HH:mm
    const timeString = `${format(start, 'HH:mm')} - ${format(end, 'HH:mm')}`;
    
    const title = userProfile?.is_company 
        ? `${timeString} | ${apt.cliente_detalles?.first_name} - ${apt.servicio_detalles?.nombre}` 
        : `${timeString} | ${apt.servicio_detalles?.nombre || 'Cita médica'}`;
    return {
      title: title,
      start: start,
      end: end,
      resource: apt,
    }
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <CalendarIcon className="w-6 h-6 text-brand-600 mr-2" />
              <span className="text-xl font-bold text-slate-900 tracking-tight">MisCitas</span>
            </div>
            <div className="flex items-center gap-4">
              {userProfile?.is_company && (
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="flex items-center gap-2 text-sm text-brand-600 hover:text-brand-700 transition-colors font-medium focus:outline-none bg-brand-50 px-3 py-1.5 rounded-lg border border-brand-100"
                >
                  <Building2 className="w-4 h-4" /> Configurar Agenda
                </button>
              )}
              {/* User Profile Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 transition-colors font-medium focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-600">
                    <User className="w-4 h-4" />
                  </div>
                  <span className="hidden md:block capitalize">
                    {userProfile?.first_name || 'Mi Perfil'}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 hidden md:block transition-transform duration-200 ${isProfileOpen ? 'rotate-180' : ''}`} />
                </button>

                {isProfileOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsProfileOpen(false)}
                    ></div>
                    <div className="absolute right-0 mt-3 w-64 bg-white rounded-xl shadow-lg border border-slate-100 p-4 z-20 animate-fade-in origin-top-right">
                      <div className="border-b border-slate-100 pb-3 mb-3">
                        <p className="text-sm font-bold text-slate-900 capitalize">
                          {userProfile?.first_name || 'Usuario'} {userProfile?.last_name || ''}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{userProfile?.email || 'email@ejemplo.com'}</p>
                      </div>
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Teléfono</span>
                          <span className="font-medium text-slate-900">{userProfile?.telefono || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Rol</span>
                          <span className="font-medium text-slate-900 capitalize">{userProfile?.is_staff ? 'Administrador' : 'Cliente'}</span>
                        </div>
                      </div>
                      <button
                        onClick={handleLogout}
                        className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-lg text-sm font-medium transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Cerrar sesión
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">

        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 capitalize">
              {userProfile?.is_company ? `Panel de Empresa: ${userProfile?.first_name}` : `Bienvenido de nuevo, ${userProfile?.first_name || 'Usuario'} 👋`}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {userProfile?.is_company ? "Gestiona la agenda y servicios de tu negocio" : "Gestiona tus próximas citas y horarios disponibles"}
            </p>
          </div>
          <div className="flex gap-3">
            <div className="bg-slate-100 p-1 rounded-lg flex">
              <button
                onClick={() => setViewMode('calendar')}
                className={`flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'calendar' ? 'bg-white shadow-sm text-brand-700' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <CalendarIcon className="w-4 h-4 mr-1.5" /> Calendario
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-white shadow-sm text-brand-700' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <List className="w-4 h-4 mr-1.5" /> Lista
              </button>
            </div>
            {!userProfile?.is_company && (
              <Link href="/reservar" className="btn-primary flex items-center shadow-md shadow-brand-200">
                <Plus className="w-4 h-4 mr-1.5" /> Agendar
              </Link>
            )}
          </div>
        </div>

        {scheduleConflicts.length > 0 && (
          <div className="mb-6 bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3 shadow-sm animate-fade-in text-sm">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="w-full">
              <h3 className="font-bold text-base">Citas Fuera de Horario</h3>
              <p className="mt-1 opacity-90 mb-3">
                Se han detectado citas programadas en horas en las que tu empresa figura como <strong>cerrada</strong>. Revisa estos horarios:
              </p>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {scheduleConflicts.map((apt) => (
                  <li key={apt.id} className="bg-white/60 p-2 rounded border border-amber-100 flex items-center justify-between text-xs">
                    <div className="flex flex-col">
                        <span className="font-bold">{format(new Date(apt.fecha_hora_inicio.replace('Z', '')), "dd/MM HH:mm")} - {format(new Date(apt.fecha_hora_fin.replace('Z', '')), "HH:mm")}</span>
                        <span className="text-slate-500 truncate max-w-[150px]">{apt.cliente_detalles?.first_name} - {apt.servicio_detalles?.nombre}</span>
                    </div>
                    <button 
                        onClick={() => setSelectedAppointment(apt)}
                        className="text-amber-700 hover:bg-amber-100 px-2 py-1 rounded font-semibold underline underline-offset-2"
                    >
                        Ver Cita
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {overlappingAppointments.length > 0 && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3 shadow-sm animate-fade-in text-sm">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div className="w-full">
              <h3 className="font-bold text-base">¡Atención: Conflicto de Horarios!</h3>
              <p className="mt-1 opacity-90 mb-3">
                Tu configuración actual indica que <strong>no aceptas citas simultáneas</strong>, sin embargo, las siguientes citas se solapan entre sí. Ajusta tu agenda para resolver el conflicto:
              </p>
              <ul className="space-y-2">
                {overlappingAppointments.map((apt) => (
                  <li key={apt.id} className="bg-white/60 p-2 rounded border border-red-100 flex items-center gap-2 font-medium">
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-xs shrink-0 inline-block align-middle mr-2">
                      {format(new Date(apt.fecha_hora_inicio.replace('Z', '')), "dd/MM/yyyy HH:mm")} - {format(new Date(apt.fecha_hora_fin.replace('Z', '')), "HH:mm")}
                    </span>
                    <span className="align-middle">
                      {apt.cliente_detalles?.first_name} {apt.cliente_detalles?.last_name} ({apt.servicio_detalles?.nombre})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 md:p-8">

          {appointments.length === 0 && (
             <div className="py-16 text-center">
               <div className="w-20 h-20 bg-brand-50 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-brand-100/50">
                 <CalendarIcon className="w-8 h-8 text-brand-400" />
               </div>
               <h3 className="text-lg font-semibold text-slate-900">
                 {userProfile?.is_company ? "Aún no tienes citas" : "No tienes citas programadas"}
               </h3>
               <p className="text-slate-500 mt-1 mb-6 max-w-sm mx-auto">
                 {userProfile?.is_company
                   ? "Cuando un cliente reserve uno de tus servicios, aparecerá aquí automáticamente."
                   : "Cuando reserves un servicio, aparecerá en tu calendario automáticamente."}
               </p>
               {!userProfile?.is_company && (
                <Link href="/reservar" className="btn-primary">Reservar tu primera cita</Link>
               )}
             </div>
          )}

          {appointments.length > 0 && viewMode === 'calendar' && (
            <div className="h-[600px] w-full style-calendar">
              <style jsx global>{`
                .rbc-calendar { font-family: inherit; }
                .rbc-header { padding: 10px 0; font-weight: 600; color: #475569; text-transform: capitalize; border-bottom: 2px solid #e2e8f0; }
                .rbc-event { background-color: #3b82f6; border-radius: 6px; padding: 4px 8px; font-size: 0.85rem; border: none; transition: transform 0.2s; }
                .rbc-event:hover { transform: scale(1.02); background-color: #2563eb; }
                .rbc-today { background-color: #eff6ff; }
                .rbc-off-range-bg { background-color: #f8fafc; }
                .rbc-time-slot { min-height: 30px !important; }
              `}</style>
              <Calendar
                localizer={localizer}
                events={calendarEvents}
                startAccessor="start"
                endAccessor="end"
                culture="es"
                onSelectEvent={(event) => setSelectedAppointment(event.resource)}
                messages={{
                  next: "Sig",
                  previous: "Ant",
                  today: "Hoy",
                  month: "Mes",
                  week: "Semana",
                  day: "Día",
                  noEventsInRange: "No hay citas en este rango de fechas.",
                  showMore: (total) => `+${total} más`
                }}
                formats={{
                  eventTimeRangeFormat: () => ''
                }}
                views={['month', 'week', 'day']}
                popup={true}
                date={calendarDate}
                onNavigate={(newDate) => setCalendarDate(newDate)}
                view={calendarView}
                onView={(newView) => setCalendarView(newView as any)}
                step={userProfile?.calendar_interval || 30}
                timeslots={1}
              />
            </div>
          )}

          {appointments.length > 0 && viewMode === 'list' && (
            <div className="space-y-4">
              {appointments.map((apt) => (
                <div 
                  key={apt.id} 
                  onClick={() => setSelectedAppointment(apt)}
                  className="border border-slate-200 rounded-xl p-5 hover:border-brand-300 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        apt.estado === 'CONFIRMED' ? 'bg-green-50 text-green-700 border-green-200' : 
                        apt.estado === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-200' : 
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}>
                        {apt.estado}
                      </span>
                      <span className="text-slate-500 font-medium text-sm">#{apt.id}</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {userProfile?.is_company 
                        ? `${apt.cliente_detalles?.first_name} ${apt.cliente_detalles?.last_name}` 
                        : apt.servicio_detalles?.nombre || 'Servicio'}
                    </h3>
                    {userProfile?.is_company && (
                      <span className="text-sm text-slate-500 block mt-0.5">{apt.servicio_detalles?.nombre}</span>
                    )}
                  </div>
                  <div className="flex flex-col md:items-end p-4 bg-slate-50 rounded-lg">
                    <span className="text-sm font-semibold text-slate-900 mb-0.5 border-b border-slate-200 pb-1 w-full text-right">
                      {format(new Date(apt.fecha_hora_inicio.replace('Z', '')), "EEEE d 'de' MMMM", { locale: es })}
                    </span>
                    <span className="text-brand-600 font-bold mt-1">
                      {format(new Date(apt.fecha_hora_inicio.replace('Z', '')), "HH:mm")} - {format(new Date(apt.fecha_hora_fin.replace('Z', '')), "HH:mm")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          
        </div>
      </main>

      {/* Appointment Details Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-slide-up">
            {/* Header */}
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Detalles de la Cita</h3>
              <button onClick={() => setSelectedAppointment(null)} className="text-slate-400 hover:text-slate-600 transition-colors bg-slate-100 hover:bg-slate-200 p-1.5 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {/* Content */}
            <div className="p-6 space-y-5">
              <div>
                <p className="text-sm font-medium text-brand-600 mb-1">Servicio Contratado</p>
                <p className="text-lg font-bold text-slate-900">{selectedAppointment.servicio_detalles?.nombre || 'Servicio'}</p>
                {selectedAppointment.servicio_detalles?.descripcion && (
                  <p className="text-sm text-slate-500 mt-1">{selectedAppointment.servicio_detalles?.descripcion}</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Fecha</p>
                  {isEditingAppointment ? (
                    <input 
                      type="date" 
                      className="w-full text-sm p-1.5 border border-slate-300 rounded focus:border-brand-500 outline-none"
                      value={editFormData.fecha}
                      onChange={(e) => setEditFormData({...editFormData, fecha: e.target.value})}
                    />
                  ) : (
                    <p className="font-medium text-slate-900 flex items-center gap-1.5">
                      <CalendarIcon className="w-4 h-4 text-brand-500" /> 
                      {format(new Date(selectedAppointment.fecha_hora_inicio.replace('Z', '')), "dd/MM/yyyy")}
                    </p>
                  )}
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Horario</p>
                  {isEditingAppointment ? (
                    <div className="flex flex-col gap-2">
                      {isLoadingTimes ? (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <div className="w-3 h-3 border-2 border-slate-200 border-t-slate-400 rounded-full animate-spin"></div>
                          Cargando horas...
                        </div>
                      ) : (
                        <select 
                          className="w-full text-sm p-1.5 border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                          value={editFormData.hora_inicio}
                          onChange={(e) => setEditFormData({...editFormData, hora_inicio: e.target.value})}
                        >
                          <option value="">Selecciona una hora</option>
                          {timeSlots.map(time => {
                            const unavailable = isTimeSlotUnavailable(time);
                            return (
                              <option key={time} value={time} disabled={unavailable}>
                                {time} {unavailable ? '(Ocupado)' : ''}
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                  ) : (
                    <p className="font-medium text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-brand-500" /> 
                      {format(new Date(selectedAppointment.fecha_hora_inicio.replace('Z', '')), "HH:mm")} - {format(new Date(selectedAppointment.fecha_hora_fin.replace('Z', '')), "HH:mm")}
                    </p>
                  )}
                </div>
              </div>

              {userProfile?.is_company ? (
                <div className="pt-5 border-t border-slate-100">
                  <p className="text-sm font-medium text-slate-500 mb-3">Información del Cliente</p>
                  <div className="flex items-center gap-3 bg-white border border-slate-200 p-3 rounded-xl">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 capitalize truncate">
                        {selectedAppointment.cliente_detalles?.first_name} {selectedAppointment.cliente_detalles?.last_name || ''}
                      </p>
                      <p className="text-sm text-slate-500 truncate">{selectedAppointment.cliente_detalles?.email}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-5 border-t border-slate-100">
                  <p className="text-sm font-medium text-slate-500 mb-3">Información de la Empresa</p>
                  <div className="flex items-center gap-3 bg-white border border-slate-200 p-3 rounded-xl">
                    <div className="w-10 h-10 rounded-full bg-brand-50 flex items-center justify-center text-brand-600 shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 capitalize truncate">
                        {selectedAppointment.servicio_detalles?.empresa_detalles?.first_name || 'Empresa'}
                      </p>
                      <p className="text-sm text-slate-500 truncate">
                        {selectedAppointment.servicio_detalles?.empresa_detalles?.email || 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Footer */}
            <div className="p-5 bg-slate-50 border-t border-slate-100 flex justify-between gap-3 rounded-b-2xl">
              {isEditingAppointment ? (
                <>
                  <button 
                    onClick={() => setIsEditingAppointment(false)} 
                    className="flex-1 px-4 py-2 text-sm font-medium text-slate-600 bg-white hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleSaveEdit} 
                    className="flex-1 px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors shadow-sm"
                  >
                    Guardar
                  </button>
                </>
              ) : (
                <>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleDeleteAppointment(selectedAppointment.id)} 
                      className="flex items-center justify-center p-2 text-red-600 bg-white hover:bg-red-50 rounded-lg transition-colors border border-red-100 shadow-sm tooltip-trigger"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={handleEditClick} 
                      className="flex items-center justify-center p-2 text-brand-600 bg-white hover:bg-brand-50 rounded-lg transition-colors border border-brand-100 shadow-sm tooltip-trigger"
                      title="Mover cita"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                  </div>
                  <button onClick={() => { setSelectedAppointment(null); setIsEditingAppointment(false); }} className="btn-secondary">
                    Cerrar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal (Company only) */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-slide-up">
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-600" />
                <h3 className="text-lg font-bold text-slate-900">Configuración de Agenda</h3>
              </div>
              <button onClick={() => setIsSettingsOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto max-h-[75vh]">
              {/* Detailed Schedule per Day */}
              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-700">Horarios por Día (Jornada Partida soportada)</label>
                
                {[1, 2, 3, 4, 5, 6, 0].map((dayNum) => {
                  const dayName = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][dayNum];
                  const dayHorarios = settingsFormData.horarios
                    .map((h, index) => ({ ...h, originalIndex: index }))
                    .filter(h => h.dia === dayNum);

                  return (
                    <div key={dayNum} className="border-b border-slate-100 pb-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-semibold text-slate-800">{dayName}</span>
                        <button 
                          onClick={() => addHorario(dayNum)}
                          className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Añadir Tramo
                        </button>
                      </div>
                      
                      {dayHorarios.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Cerrado / Sin horario definido</p>
                      ) : (
                        <div className="space-y-2">
                          {dayHorarios.map((h) => (
                            <div key={h.originalIndex} className="flex items-center gap-2">
                              <input 
                                type="time" 
                                className="text-xs p-1.5 border border-slate-200 rounded"
                                value={h.hora_inicio.substring(0, 5)}
                                onChange={(e) => updateHorario(h.originalIndex, 'hora_inicio', e.target.value)}
                              />
                              <span className="text-slate-400">-</span>
                              <input 
                                type="time" 
                                className="text-xs p-1.5 border border-slate-200 rounded"
                                value={h.hora_fin.substring(0, 5)}
                                onChange={(e) => updateHorario(h.originalIndex, 'hora_fin', e.target.value)}
                              />
                              <button 
                                onClick={() => removeHorario(h.originalIndex)}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Calendar Interval */}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Intervalo de Calendario (minutos)</label>
                <select 
                  className="input-field"
                  value={settingsFormData.calendar_interval}
                  onChange={(e) => setSettingsFormData({...settingsFormData, calendar_interval: parseInt(e.target.value)})}
                >
                  <option value={15}>15 minutos</option>
                  <option value={30}>30 minutos</option>
                  <option value={45}>45 minutos</option>
                  <option value={60}>1 hora</option>
                </select>
                <p className="text-xs text-slate-500 mt-1.5">Define cómo se divide visualmente tu agenda y los huecos disponibles para reserva.</p>
              </div>

              {/* Concurrency */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <p className="text-sm font-bold text-slate-900">Permitir citas simultáneas</p>
                  <p className="text-xs text-slate-500">Si se activa, el sistema no detectará conflictos por solapamiento.</p>
                </div>
                <button 
                  onClick={() => setSettingsFormData({...settingsFormData, allow_concurrent_appointments: !settingsFormData.allow_concurrent_appointments})}
                  className={`w-12 h-6 rounded-full transition-colors relative ${settingsFormData.allow_concurrent_appointments ? 'bg-brand-600' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${settingsFormData.allow_concurrent_appointments ? 'left-7' : 'left-1'}`}></div>
                </button>
              </div>
            </div>

            <div className="p-5 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button 
                onClick={() => setIsSettingsOpen(false)} 
                className="btn-secondary"
              >
                Cancelar
              </button>
              <button 
                onClick={handleSaveSettings}
                className="btn-primary"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
