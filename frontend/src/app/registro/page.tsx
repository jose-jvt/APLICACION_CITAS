"use client";

import { useState } from "react";
import Link from 'next/link';
import { ArrowLeft, Mail, Lock, User, Phone, Building2 } from 'lucide-react';
import { useRouter } from "next/navigation";
import api from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    password: "",
    isCompany: false,
    allowConcurrentAppointments: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    
    try {
      // 1. Create User
      await api.post('users/', {
        email: formData.email,
        password: formData.password,
        first_name: formData.firstName,
        last_name: formData.lastName,
        telefono: formData.phone,
        is_company: formData.isCompany,
        is_client: !formData.isCompany,
        allow_concurrent_appointments: formData.allowConcurrentAppointments
      });
      
      // 2. Auto-login
      const tokenResponse = await api.post('token/', {
        email: formData.email,
        password: formData.password
      });
      localStorage.setItem('access_token', tokenResponse.data.access);
      localStorage.setItem('refresh_token', tokenResponse.data.refresh);
      
      router.push('/dashboard');
    } catch (err: any) {
      if (err.response?.data?.email) {
        setError("Este correo ya está registrado.");
      } else {
        setError("Error al crear la cuenta. Por favor, intenta de nuevo.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 relative p-4 py-8">
      <Link href="/" className="absolute top-6 left-6 text-slate-500 hover:text-brand-600 flex items-center gap-2 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Volver
      </Link>

      <div className="w-full max-w-md animate-fade-in">
        <div className="glass-card">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Crea tu cuenta</h2>
            <p className="text-sm text-slate-500">Únete a nuestra plataforma para gestionar tus citas</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 mb-2 text-sm text-red-700 bg-red-100 rounded-lg" role="alert">
                {error}
              </div>
            )}
            
            <div className="flex gap-4 mb-6">
              <button
                type="button"
                className={`flex-1 py-3 px-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${!formData.isCompany ? 'bg-brand-50 border-brand-500 text-brand-700 shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                onClick={() => setFormData({...formData, isCompany: false})}
              >
                <User className="w-5 h-5" />
                <span className="text-sm font-medium">Soy Cliente</span>
              </button>
              <button
                type="button"
                className={`flex-1 py-3 px-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${formData.isCompany ? 'bg-brand-50 border-brand-500 text-brand-700 shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                onClick={() => setFormData({...formData, isCompany: true})}
              >
                <Building2 className="w-5 h-5" />
                <span className="text-sm font-medium">Soy Empresa</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {formData.isCompany ? 'Nombre Empresa' : 'Nombre'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    name="firstName"
                    required
                    className="input-field pl-10"
                    placeholder="Juan"
                    value={formData.firstName}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {formData.isCompany ? 'Categoría/Apellidos' : 'Apellidos'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="lastName"
                    required={!formData.isCompany}
                    className="input-field"
                    placeholder={formData.isCompany ? 'Ej. Salud, Belleza' : 'Pérez'}
                    value={formData.lastName}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="tel"
                  name="phone"
                  className="input-field pl-10"
                  placeholder="+34 600 000 000"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Correo Electrónico</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="email"
                  name="email"
                  required
                  className="input-field pl-10"
                  placeholder="tu@email.com"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="password"
                  name="password"
                  required
                  className="input-field pl-10"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                />
              </div>
            </div>

            {formData.isCompany && (
              <div className="flex items-start mt-4 bg-brand-50 p-4 rounded-xl border border-brand-100">
                <div className="flex items-center h-5">
                  <input
                    id="concurrent-appointments"
                    type="checkbox"
                    checked={formData.allowConcurrentAppointments}
                    onChange={(e) => setFormData({...formData, allowConcurrentAppointments: e.target.checked})}
                    className="w-4 h-4 text-brand-600 bg-white border-slate-300 rounded focus:ring-brand-500"
                  />
                </div>
                <div className="ml-3 text-sm">
                  <label htmlFor="concurrent-appointments" className="font-medium text-brand-900 cursor-pointer">
                    Permitir Citas Simultáneas
                  </label>
                  <p className="text-brand-700 mt-1">
                    Si se activa, múltiples clientes podrán reservar la misma franja horaria. Si se desactiva, la franja quedará bloqueada al recibir la primera reserva.
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full flex justify-center py-3 mt-6"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                "Registrarse"
              )}
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-slate-500">
            ¿Ya tienes una cuenta?{" "}
            <Link href="/login" className="font-semibold text-brand-600 hover:text-brand-500">
              Inicia Sesión
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
