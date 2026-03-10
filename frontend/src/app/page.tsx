import Link from 'next/link';
import { Calendar, Clock, ShieldCheck, ArrowRight } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden bg-slate-50">
      
      {/* Background decoration */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-brand-200/50 blur-3xl mix-blend-multiply pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-200/50 blur-3xl mix-blend-multiply pointer-events-none" />

      <main className="z-10 w-full max-w-5xl px-6 flex flex-col items-center text-center animate-fade-in">
        
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-sm font-medium mb-6 border border-brand-100 shadow-sm">
          <Calendar className="w-4 h-4" />
          Sistema Inteligente
        </span>

        <h1 className="text-5xl md:text-7xl font-extrabold text-slate-900 tracking-tight leading-[1.1] mb-6 drop-shadow-sm">
          Gestiona tus <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 to-blue-500">citas médicas</span><br className="hidden md:block"/> en segundos.
        </h1>
        
        <p className="text-lg md:text-xl text-slate-600 max-w-2xl mb-10 leading-relaxed font-light">
          La plataforma más rápida y elegante para reservar tu espacio. Di adiós a las esperas telefónicas y organiza tu tiempo de manera inteligente.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto mb-16">
          <Link href="/reservar" className="btn-primary group text-base px-8 py-3.5">
            Reservar ahora
            <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link href="/login" className="btn-secondary text-base px-8 py-3.5">
            Iniciar sesión
          </Link>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mt-12">
          
          <div className="glass-card flex flex-col items-center text-center group hover:scale-[1.02] transition-transform duration-300">
            <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600 mb-4 group-hover:bg-brand-600 group-hover:text-white transition-colors duration-300">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Disponibilidad 24/7</h3>
            <p className="text-slate-500 text-sm">Reserva en cualquier momento, desde cualquier dispositivo.</p>
          </div>

          <div className="glass-card flex flex-col items-center text-center group hover:scale-[1.02] transition-transform duration-300">
            <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600 mb-4 group-hover:bg-brand-600 group-hover:text-white transition-colors duration-300">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Gestión Intuitiva</h3>
            <p className="text-slate-500 text-sm">Reprograma o cancela tus citas con solo dos clics.</p>
          </div>

          <div className="glass-card flex flex-col items-center text-center group hover:scale-[1.02] transition-transform duration-300">
            <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600 mb-4 group-hover:bg-brand-600 group-hover:text-white transition-colors duration-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Seguridad Total</h3>
            <p className="text-slate-500 text-sm">Tus datos médicos y personales están cifrados y protegidos.</p>
          </div>

        </div>
      </main>
    </div>
  );
}
