"use client";

import { useState, useEffect } from "react";
import { format, getDay } from 'date-fns';
import Link from 'next/link';
import { ArrowLeft, Calendar as CalendarIcon, Clock, CheckCircle, ArrowRight, Building2, AlertTriangle } from 'lucide-react';
import { useRouter } from "next/navigation";
import api from '@/lib/api';

export default function ReservarPage() {
  const router = useRouter();
  const [step, setStep] = useState(1); // 1: Empresa, 2: Servicio, 3: FechaHora, 4: Confir
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<number | null>(null);
  const [selectedService, setSelectedService] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [services, setServices] = useState<any[]>([]);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);
  const [isLoadingServices, setIsLoadingServices] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unavailableTimes, setUnavailableTimes] = useState<{start: string, end: string}[]>([]);
  const [error, setError] = useState("");

  const [selectedCompanyData, setSelectedCompanyData] = useState<any>(null);

  const getTimeSlotsForDate = () => {
    if (!selectedCompanyData || !selectedDate) return [];
    
    const date = new Date(selectedDate + 'T00:00:00');
    const day = getDay(date); // 0=Sun, 1=Mon, ..., 6=Sat
    const interval = selectedCompanyData.calendar_interval || 30;

    // Filter horarios for this day
    const dayHorarios = (selectedCompanyData.horarios || []).filter((h: any) => h.dia === day);
    
    if (dayHorarios.length === 0) {
      // Fallback to legacy fields if no specific horarios are defined for this day
      // But only if working_days matches. This is for backward compatibility.
      const workingDays = (selectedCompanyData.working_days || "").split(',').map(Number);
      if (workingDays.includes(day)) {
        const slots = [];
        const start = selectedCompanyData.work_start || "09:00";
        const end = selectedCompanyData.work_end || "18:00";
        let current = new Date(`2000-01-01T${start.substring(0, 5)}:00`);
        const endTime = new Date(`2000-01-01T${end.substring(0, 5)}:00`);
        while (current < endTime) {
          slots.push(format(current, 'HH:mm'));
          current = new Date(current.getTime() + interval * 60000);
        }
        return slots;
      }
      return [];
    }

    const slots: string[] = [];
    dayHorarios.forEach((h: any) => {
      let current = new Date(`2000-01-01T${h.hora_inicio.substring(0, 5)}:00`);
      const endTime = new Date(`2000-01-01T${h.hora_fin.substring(0, 5)}:00`);
      while (current < endTime) {
        slots.push(format(current, 'HH:mm'));
        current = new Date(current.getTime() + interval * 60000);
      }
    });

    return sortedUnique(slots);
  };

  const sortedUnique = (arr: string[]) => Array.from(new Set(arr)).sort();

  const timeSlots = getTimeSlotsForDate();

  useEffect(() => {
    // Ensure the user is authenticated before they can book
    const token = localStorage.getItem('access_token');
    if (!token) {
      router.push('/login');
      return;
    }

    // Fetch available companies
    const fetchCompanies = async () => {
      try {
        const response = await api.get('empresas/');
        setCompanies(response.data);
      } catch (err) {
        console.error("No se pudieron cargar las empresas", err);
        setError("Error de conexión al cargar empresas.");
      } finally {
        setIsLoadingCompanies(false);
      }
    };
    fetchCompanies();
  }, [router]);

  useEffect(() => {
    if (!selectedCompany) {
      setSelectedCompanyData(null);
      return;
    }
    
    const company = companies.find(c => c.id === selectedCompany);
    setSelectedCompanyData(company);

    const fetchServices = async () => {
      setIsLoadingServices(true);
      try {
        const response = await api.get(`servicios/?empresa=${selectedCompany}`);
        setServices(response.data);
      } catch (err) {
        console.error("No se pudieron cargar los servicios", err);
        setError("Error al cargar servicios.");
      } finally {
        setIsLoadingServices(false);
      }
    };
    fetchServices();
  }, [selectedCompany]);

  // Fetch unavailable times when a company and date are selected
  useEffect(() => {
    if (!selectedCompany || !selectedDate) {
      setUnavailableTimes([]);
      return;
    }

    const fetchUnavailableTimes = async () => {
      try {
        const response = await api.get(`appointments/unavailable_times/?empresa=${selectedCompany}&date=${selectedDate}`);
        setUnavailableTimes(response.data);
      } catch (err) {
        console.error("Error al cargar horarios de ocupación", err);
      }
    };
    
    fetchUnavailableTimes();
  }, [selectedCompany, selectedDate]);

  const handleNextStep = async () => {
    if (step === 3) {
      await handleConfirmReservation();
    } else if (step < 4) {
      setStep(step + 1);
    }
  };

  const handleConfirmReservation = async () => {
    if (!selectedService || !selectedDate || !selectedTime) return;
    
    setIsSubmitting(true);
    setError("");

    // Construct datetime strings precisely in local time
    const [hours, minutes] = selectedTime.split(':').map(Number);
    const startDateObj = new Date(selectedDate);
    startDateObj.setHours(hours, minutes, 0, 0);

    const service = services.find(s => s.id === selectedService);
    const duration = service?.duracion_minutos || 45;
    const endDateObj = new Date(startDateObj.getTime() + duration * 60000);

    // Format manually to YYYY-MM-DDTHH:mm:00 to keep local time timezone-agnostic to the frontend
    const formatLocal = (d: Date) => {
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
    };

    const startDateTime = formatLocal(startDateObj);
    const endDateTime = formatLocal(endDateObj);

    try {
      await api.post('appointments/', {
        servicio: selectedService,
        fecha_hora_inicio: startDateTime,
        fecha_hora_fin: endDateTime,
        estado: 'CONFIRMED'
      });
      setStep(4); // Go to success step
    } catch (err: any) {
      console.error(err);
      
      // Handle the custom validation error from the serializer
      if (err.response?.data?.non_field_errors) {
        setError(err.response.data.non_field_errors[0]);
      } else {
        setError(err.response?.data?.detail || "Hubo un error al reservar la cita. Por favor intenta otra vez.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper function to check if a specific timeSlot string ("HH:MM") overlaps with unavailable times
  const isTimeSlotUnavailable = (timeStr: string) => {
    if (!selectedService || unavailableTimes.length === 0) return false;

    const service = services.find(s => s.id === selectedService);
    const duration = service?.duracion_minutos || 45;

    // Convert timeStr into a comparable numeric value (minutes from midnight)
    const [startH, startM] = timeStr.split(':').map(Number);
    const proposedStart = startH * 60 + startM;
    const proposedEnd = proposedStart + duration;

    for (const busy of unavailableTimes) {
      const [busyStartH, busyStartM] = busy.start.split(':').map(Number);
      const busyStart = busyStartH * 60 + busyStartM;
      
      const [busyEndH, busyEndM] = busy.end.split(':').map(Number);
      const busyEnd = busyEndH * 60 + busyEndM;

      // Overlap formula: (NewStart < OldEnd) AND (NewEnd > OldStart)
      if (proposedStart < busyEnd && proposedEnd > busyStart) {
        return true;
      }
    }
    return false;
  };

  const isWorkingDay = (dateStr: string) => {
    if (!selectedCompanyData || !dateStr) return true;
    const date = new Date(dateStr + 'T00:00:00');
    const day = getDay(date); // 0=Sun, 1=Mon, ..., 6=Sat
    
    // Check if there are specific horarios for this day
    const hasHorarios = (selectedCompanyData.horarios || []).some((h: any) => h.dia === day);
    if (hasHorarios) return true;

    // Fallback to legacy working_days
    const workingDays = (selectedCompanyData.working_days || "").split(',').map(Number);
    return workingDays.includes(day);
  };

  const isStepValid = () => {
    if (step === 1) return selectedCompany !== null;
    if (step === 2) return selectedService !== null;
    if (step === 3) return selectedDate !== "" && selectedTime !== "";
    return true;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 relative p-4 py-12">
      <Link href="/dashboard" className="absolute top-6 left-6 text-slate-500 hover:text-brand-600 flex items-center gap-2 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Volver al Panel
      </Link>

      <div className="w-full max-w-xl animate-fade-in">
        
        {/* Progress Bar */}
        <div className="mb-8 px-4">
          <div className="flex items-center justify-between relative">
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-slate-200 rounded-full z-0"></div>
            <div 
              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-brand-500 rounded-full z-0 transition-all duration-300"
              style={{ width: `${((step - 1) / 3) * 100}%` }}
            ></div>
            
            {[1, 2, 3, 4].map((num) => (
              <div 
                key={num} 
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center transition-colors duration-300 ${
                  step >= num ? 'bg-brand-600 text-white shadow-sm' : 'bg-white border-2 border-slate-200 text-slate-400'
                }`}
              >
                {step > num ? <CheckCircle className="w-4 h-4" /> : <span className="text-sm font-semibold">{num}</span>}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs font-medium text-slate-500 px-1">
            <span>Empresa</span>
            <span>Servicio</span>
            <span>Fecha y Hora</span>
            <span>Confirmación</span>
          </div>
        </div>

        <div className="glass-card">
          
          {error && (
            <div className="p-3 mb-6 text-sm text-red-700 bg-red-100 rounded-lg text-center" role="alert">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Selecciona una Empresa</h2>
                <p className="text-slate-500">¿Con quién quieres agendar tu cita?</p>
              </div>

              <div className="space-y-3">
                {isLoadingCompanies && !error ? (
                  <div className="text-center py-6 text-slate-500 flex flex-col items-center">
                    <div className="w-6 h-6 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-2" />
                    Cargando empresas...
                  </div>
                ) : companies.length === 0 && !error ? (
                  <div className="text-center py-6 text-slate-500">
                    No hay empresas registradas actualmente.
                  </div>
                ) : (
                  companies.map((company) => (
                    <label 
                      key={company.id}
                      className={`block w-full cursor-pointer rounded-xl border-2 p-4 transition-all duration-200 ${
                        selectedCompany === company.id 
                          ? 'border-brand-500 bg-brand-50 shadow-sm' 
                          : 'border-slate-100 bg-white hover:border-brand-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <input 
                            type="radio" 
                            name="company" 
                            value={company.id}
                            className="w-4 h-4 text-brand-600 border-slate-300 focus:ring-brand-500" 
                            onChange={() => {
                              setSelectedCompany(company.id);
                              setSelectedService(null); // Reset service when company changes
                            }}
                            checked={selectedCompany === company.id}
                          />
                          <div className="ml-4 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-brand-100 flex items-center justify-center text-brand-600 shrink-0">
                              <Building2 className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="block font-bold text-slate-900 capitalize">{company.name}</span>
                              <span className="block text-sm text-slate-500">{company.email}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Selecciona un servicio</h2>
                <p className="text-slate-500">De <span className="capitalize font-medium text-slate-700">{companies.find(c => c.id === selectedCompany)?.name}</span></p>
              </div>

              <div className="space-y-3">
                {isLoadingServices && !error ? (
                  <div className="text-center py-6 text-slate-500 flex flex-col items-center">
                    <div className="w-6 h-6 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-2" />
                    Cargando servicios disponibles...
                  </div>
                ) : services.length === 0 && !error ? (
                  <div className="text-center py-6 text-slate-500">
                    No hay servicios disponibles en este momento.
                  </div>
                ) : (
                  services.map((service) => (
                    <label 
                      key={service.id}
                      className={`block w-full cursor-pointer rounded-xl border-2 p-4 transition-all duration-200 ${
                        selectedService === service.id 
                          ? 'border-brand-500 bg-brand-50 shadow-sm' 
                          : 'border-slate-100 bg-white hover:border-brand-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <input 
                            type="radio" 
                            name="service" 
                            value={service.id}
                            className="w-4 h-4 text-brand-600 border-slate-300 focus:ring-brand-500" 
                            onChange={() => setSelectedService(service.id)}
                            checked={selectedService === service.id}
                          />
                          <div className="ml-4">
                            <span className="block font-medium text-slate-900">{service.nombre}</span>
                            <span className="flex items-center text-sm text-slate-500 mt-1">
                              <Clock className="w-3.5 h-3.5 mr-1" /> {service.duracion_minutos} min
                            </span>
                          </div>
                        </div>
                        <span className="font-semibold text-brand-700">{service.precio}€</span>
                      </div>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Selecciona fecha y hora</h2>
                <p className="text-slate-500">Encuentra el momento perfecto</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Fecha</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <CalendarIcon className="h-5 w-5 text-slate-400" />
                    </div>
                    <input 
                      type="date"
                      className={`input-field pl-10 cursor-pointer ${selectedDate && !isWorkingDay(selectedDate) ? 'border-red-300 bg-red-50' : ''}`}
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                  {selectedDate && !isWorkingDay(selectedDate) && (
                    <p className="text-xs text-red-600 mt-1 font-medium flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Esta empresa no trabaja los {format(new Date(selectedDate + 'T00:00:00'), 'EEEE', { locale: require('date-fns/locale').es })}.
                    </p>
                  )}
                </div>

                {selectedDate && isWorkingDay(selectedDate) && (
                  <div className="pt-4 border-t border-slate-100">
                    <label className="block text-sm font-medium text-slate-700 mb-3">Horarios disponibles</label>
                    <div className="grid grid-cols-3 gap-3">
                      {timeSlots.map((time) => {
                        const isBusy = isTimeSlotUnavailable(time);
                        return (
                          <button
                            key={time}
                            type="button"
                            onClick={() => setSelectedTime(time)}
                            disabled={isBusy}
                            className={`py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                              isBusy
                                ? 'bg-slate-100/50 text-slate-300 border-dashed border border-slate-200 cursor-not-allowed'
                                : selectedTime === time
                                  ? 'bg-brand-600 text-white shadow-md shadow-brand-200'
                                  : 'bg-white border text-slate-700 hover:border-brand-300 hover:bg-slate-50'
                            }`}
                          >
                            {time}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="text-center space-y-6 animate-fade-in">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">¡Cita Confirmada!</h2>
              <p className="text-slate-600 text-base max-w-sm mx-auto">
                Tu cita para <span className="font-semibold">{services.find(s => s.id === selectedService)?.nombre}</span> ha sido programada con éxito para el <span className="font-semibold">{selectedDate}</span> a las <span className="font-semibold">{selectedTime}</span>.
              </p>
              
              <div className="pt-6 border-t border-slate-100 mt-8">
                <Link href="/dashboard" className="btn-secondary w-full">Ir a mi Calendario</Link>
              </div>
            </div>
          )}

          {step < 4 && (
            <div className="mt-8 flex gap-3">
              {step > 1 && (
                <button 
                  onClick={() => setStep(step - 1)}
                  disabled={isSubmitting}
                  className="btn-secondary w-1/3 disabled:opacity-50"
                >
                  Atrás
                </button>
              )}
              <button 
                onClick={handleNextStep}
                disabled={!isStepValid() || isSubmitting}
                className={`btn-primary ${step === 1 ? 'w-full' : 'flex-1'} disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : step === 3 ? 'Confirmar Reserva' : 'Continuar'} 
                {step < 3 && <ArrowRight className="w-4 h-4 ml-2" />}
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
