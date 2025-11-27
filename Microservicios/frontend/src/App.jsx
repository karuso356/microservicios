import React, { useState, useEffect } from 'react';
import { LogIn, UserPlus, Calendar, List, DollarSign, PlusCircle, Trash2, Home, Package, Info, CheckCircle } from 'lucide-react';

// --- CONFIGURACIÓN DE ENDPOINTS (Mapeados al Host) ---
// El navegador accede a los puertos expuestos en localhost
const AUTH_SERVICE_URL = 'http://localhost:8001';   // Microservicio Python (Usuarios)
const APPOINTMENT_SERVICE_URL = 'http://localhost:8002'; // Microservicio Java (Citas)
const PLANS_SERVICE_URL = 'http://localhost:8003';    // Microservicio Go (Planes)

// Función auxiliar para manejar la lógica de reintentos con backoff exponencial
const fetchWithRetry = async (url, options = {}, retries = 3) => {
    const defaultDelay = 1000;
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) {
                // Intenta parsear el error del cuerpo si está disponible
                const errorBody = await response.json().catch(() => ({ detail: 'Error desconocido del servidor.' }));
                // Lanza un error con el mensaje del backend o el estado HTTP
                throw new Error(errorBody.detail || `Error HTTP! Estado: ${response.status}`);
            }
            return response;
        } catch (error) {
            if (i < retries - 1) {
                // Calcula el tiempo de espera con backoff exponencial
                const delay = defaultDelay * Math.pow(2, i) + Math.random() * 500;
                console.warn(`Intento ${i + 1} fallido (${error.message}). Reintentando en ${Math.round(delay)}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            } else {
                console.error('Fallo en todos los intentos de fetch.', error);
                throw error; // Lanza el error final
            }
        }
    }
};

const App = () => {
    // --- ESTADO GLOBAL DE LA APLICACIÓN ---
    const [userId, setUserId] = useState(null);
    const [message, setMessage] = useState('');
    const [activeTab, setActiveTab] = useState('auth'); // 'auth', 'appointments', 'plans'

    // --- ESTADO DE DATOS DE LOS SERVICIOS ---
    const [appointments, setAppointments] = useState([]);
    const [plans, setPlans] = useState([]);

    // --- ESTADO DE FORMULARIOS ---
    const [authForm, setAuthForm] = useState({ username: '', password: '' });
    const [appointmentForm, setAppointmentForm] = useState({ patient_name: '', date: '', description: '' });
    const [planForm, setPlanForm] = useState({ name: '', price: '' });


    // --- MANEJO DE AUTENTICACIÓN (SERVICIO PYTHON: 8001) ---

    const handleAuthChange = (e) => {
        setAuthForm({ ...authForm, [e.target.name]: e.target.value });
    };

    const handleAuthAction = async (endpoint, successMessage) => {
        setMessage('');
        try {
            const response = await fetchWithRetry(`${AUTH_SERVICE_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(authForm),
            });
            const data = await response.json();

            if (endpoint === '/users/login') {
                if (data.access_token && data.user_id) {
                    setUserId(data.user_id);
                    setMessage(`${successMessage} Usuario: ${data.user_id}`);
                    setActiveTab('appointments'); // Redirigir a citas después de iniciar sesión
                } else {
                    throw new Error('Respuesta de login inválida o incompleta.');
                }
            } else {
                setMessage(successMessage);
            }
            setAuthForm({ username: '', password: '' });
        } catch (error) {
            setMessage(`Error de Autenticación: ${error.message}`);
        }
    };

    const handleLogout = () => {
        setUserId(null);
        setAppointments([]);
        setMessage('Sesión cerrada exitosamente.');
        setActiveTab('auth');
    };

    // --- MANEJO DE CITAS (SERVICIO JAVA: 8002) ---

    // 1. Obtener Citas
    const fetchAppointments = async () => {
        if (!userId) return;
        try {
            const response = await fetchWithRetry(`${APPOINTMENT_SERVICE_URL}/appointments`, {
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await response.json();

            // Filtrar las citas para mostrar solo las del usuario logueado
            const userAppointments = data.filter(appointment => appointment.user_id === userId);
            setAppointments(userAppointments);
            setMessage('Citas actualizadas.');
        } catch (error) {
            setMessage(`Error al cargar citas: ${error.message}`);
            setAppointments([]);
        }
    };

    // 2. Crear Cita
    const handleAppointmentSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        if (!userId) {
            setMessage('Debe iniciar sesión para agendar una cita.');
            return;
        }

        try {
            // Asegúrate de enviar la fecha en formato ISO
            const appointmentData = {
                ...appointmentForm,
                user_id: userId,
                // Formato simple para pasar al backend (ej. 2024-01-01T10:00:00)
                date: new Date(appointmentForm.date).toISOString().slice(0, 19).replace('T', ' '),
            };

            const response = await fetchWithRetry(`${APPOINTMENT_SERVICE_URL}/appointments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(appointmentData),
            });
            await response.json();
            setMessage('Cita agendada con éxito.');
            setAppointmentForm({ patient_name: '', date: '', description: '' });
            fetchAppointments(); // Recargar lista
        } catch (error) {
            setMessage(`Error al crear cita: ${error.message}`);
        }
    };

    // 3. Eliminar Cita
    const handleDeleteAppointment = async (id) => {
        setMessage('');
        // Usar un modal o un mensaje de confirmación
        if (!window.confirm('¿Está seguro de que desea eliminar esta cita?')) return;
        try {
            await fetchWithRetry(`${APPOINTMENT_SERVICE_URL}/appointments/${id}`, {
                method: 'DELETE',
            });
            setMessage(`Cita ${id} eliminada.`);
            fetchAppointments(); // Recargar lista
        } catch (error) {
            setMessage(`Error al eliminar cita: ${error.message}`);
        }
    };


    // --- MANEJO DE PLANES (SERVICIO GO: 8003) ---

    // 1. Obtener Planes
    const fetchPlans = async () => {
        try {
            const response = await fetchWithRetry(`${PLANS_SERVICE_URL}/plans`, {
                headers: { 'Content-Type': 'application/json' }
            });
            const data = await response.json();
            setPlans(data);
            setMessage('Planes disponibles cargados.');
        } catch (error) {
            setMessage(`Error al cargar planes: ${error.message}`);
            setPlans([]);
        }
    };

    // 2. Registrar Plan (Simulación de Admin/Setup)
    const handlePlanRegister = async (e) => {
        e.preventDefault();
        setMessage('');

        try {
            const planData = {
                name: planForm.name,
                // Asegurar que el precio sea un número
                price: parseFloat(planForm.price),
            };
            const response = await fetchWithRetry(`${PLANS_SERVICE_URL}/plans`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(planData),
            });
            await response.json();
            setMessage('Plan registrado con éxito.');
            setPlanForm({ name: '', price: '' });
            fetchPlans(); // Recargar lista
        } catch (error) {
            setMessage(`Error al registrar plan: ${error.message}`);
        }
    };

    // 3. Comprar Plan
    const handlePlanPurchase = async (planId) => {
        setMessage('');
        if (!userId) {
            setMessage('Debe iniciar sesión para comprar un plan.');
            return;
        }

        try {
            const response = await fetchWithRetry(`${PLANS_SERVICE_URL}/plans/purchase`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, plan_id: planId }),
            });
            const data = await response.json();
            setMessage(`¡Compra exitosa! ${data.message || 'Plan comprado correctamente.'}`);
        } catch (error) {
            setMessage(`Error al comprar plan: ${error.message}`);
        }
    };

    // --- EFECTOS DE CARGA DE DATOS ---
    useEffect(() => {
        // Cargar planes al inicio
        fetchPlans();
    }, []);

    useEffect(() => {
        // Cargar citas solo si el usuario está autenticado
        if (userId) {
            fetchAppointments();
        } else {
            setAppointments([]);
        }
    }, [userId]);


    // --- COMPONENTES DE VISTA ---

    const AuthSection = () => (
        <div className="p-6 bg-white/70 backdrop-blur-sm rounded-xl shadow-2xl space-y-6 max-w-lg w-full">
            <h2 className="text-3xl font-extrabold text-indigo-700 flex items-center">
                <LogIn className="mr-3 w-7 h-7" />
                Acceso de Usuarios (Python: 8001)
            </h2>
            <p className="text-gray-600">Regístrate o inicia sesión para acceder a los servicios.</p>

            <div className="space-y-4">
                <input
                    type="text"
                    name="username"
                    value={authForm.username}
                    onChange={handleAuthChange}
                    placeholder="Nombre de Usuario"
                    className="w-full p-3 border border-indigo-300 rounded-lg focus:ring-2 focus:ring-indigo-500 transition duration-150"
                    required
                />
                <input
                    type="password"
                    name="password"
                    value={authForm.password}
                    onChange={handleAuthChange}
                    placeholder="Contraseña"
                    className="w-full p-3 border border-indigo-300 rounded-lg focus:ring-2 focus:ring-indigo-500 transition duration-150"
                    required
                />
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
                <button
                    onClick={() => handleAuthAction('/users/login', 'Inicio de sesión exitoso.')}
                    className="flex-1 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition duration-200 shadow-md transform hover:scale-[1.02]"
                >
                    <LogIn className="inline w-5 h-5 mr-2" /> Iniciar Sesión
                </button>
                <button
                    onClick={() => handleAuthAction('/users/register', 'Registro exitoso. ¡Ahora inicia sesión!')}
                    className="flex-1 px-6 py-3 bg-gray-500 text-white font-semibold rounded-lg hover:bg-gray-600 transition duration-200 shadow-md transform hover:scale-[1.02]"
                >
                    <UserPlus className="inline w-5 h-5 mr-2" /> Registrar
                </button>
            </div>
        </div>
    );

    const AppointmentsSection = () => (
        <div className="space-y-8">
            <h2 className="text-3xl font-extrabold text-indigo-700 flex items-center">
                <Calendar className="mr-3 w-7 h-7" />
                Agendamiento de Citas (Java: 8002)
            </h2>

            {/* Formulario de Cita */}
            <div className="bg-white p-6 rounded-xl shadow-xl">
                <h3 className="text-xl font-semibold text-indigo-600 mb-4 flex items-center">
                    <PlusCircle className="mr-2 w-5 h-5" /> Agendar Nueva Cita
                </h3>
                <form onSubmit={handleAppointmentSubmit} className="space-y-4">
                    <input
                        type="text"
                        value={appointmentForm.patient_name}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, patient_name: e.target.value })}
                        placeholder="Nombre del Paciente"
                        className="w-full p-3 border rounded-lg focus:ring-indigo-500"
                        required
                    />
                    <input
                        type="datetime-local"
                        value={appointmentForm.date}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, date: e.target.value })}
                        className="w-full p-3 border rounded-lg focus:ring-indigo-500"
                        required
                    />
                    <textarea
                        value={appointmentForm.description}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, description: e.target.value })}
                        placeholder="Motivo de la Cita"
                        className="w-full p-3 border rounded-lg h-24 focus:ring-indigo-500"
                        required
                    />
                    <button
                        type="submit"
                        className="w-full px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 transition duration-200 shadow-md"
                    >
                        Confirmar Cita
                    </button>
                </form>
            </div>

            {/* Lista de Citas */}
            <div className="bg-white p-6 rounded-xl shadow-xl">
                <h3 className="text-xl font-semibold text-indigo-600 mb-4 flex items-center">
                    <List className="mr-2 w-5 h-5" /> Mis Citas
                </h3>
                {appointments.length === 0 ? (
                    <p className="text-gray-500 italic">No hay citas agendadas.</p>
                ) : (
                    <ul className="space-y-3">
                        {appointments.map((appointment) => (
                            <li key={appointment.id} className="flex justify-between items-center p-3 border-b hover:bg-indigo-50 rounded-md transition duration-150">
                                <div>
                                    <p className="font-semibold text-indigo-800">{appointment.patient_name}</p>
                                    <p className="text-sm text-gray-600">
                                        <Info className="inline w-4 h-4 mr-1 text-indigo-400" />
                                        {new Date(appointment.date).toLocaleString('es-CO')}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">{appointment.description}</p>
                                </div>
                                <button
                                    onClick={() => handleDeleteAppointment(appointment.id)}
                                    className="p-2 text-red-500 hover:text-red-700 transition duration-150 rounded-full hover:bg-red-100"
                                    title="Eliminar Cita"
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );

    const PlansSection = () => (
        <div className="space-y-8">
            <h2 className="text-3xl font-extrabold text-indigo-700 flex items-center">
                <DollarSign className="mr-3 w-7 h-7" />
                Compra de Planes (Go: 8003)
            </h2>

            {/* Formulario de Registro de Planes (Simulación de Admin/Setup) */}
            <div className="bg-white p-6 rounded-xl shadow-xl">
                <h3 className="text-xl font-semibold text-indigo-600 mb-4 flex items-center">
                    <Package className="mr-2 w-5 h-5" /> Registrar Nuevo Plan (Admin)
                </h3>
                <form onSubmit={handlePlanRegister} className="space-y-4">
                    <input
                        type="text"
                        value={planForm.name}
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                        placeholder="Nombre del Plan (e.g., Premium)"
                        className="w-full p-3 border rounded-lg focus:ring-indigo-500"
                        required
                    />
                    <input
                        type="number"
                        step="0.01"
                        value={planForm.price}
                        onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                        placeholder="Precio (ej. 99.99)"
                        className="w-full p-3 border rounded-lg focus:ring-indigo-500"
                        required
                    />
                    <button
                        type="submit"
                        className="w-full px-6 py-3 bg-yellow-500 text-white font-bold rounded-lg hover:bg-yellow-600 transition duration-200 shadow-md"
                    >
                        Registrar Plan
                    </button>
                </form>
            </div>

            {/* Lista de Planes */}
            <div className="bg-white p-6 rounded-xl shadow-xl">
                <h3 className="text-xl font-semibold text-indigo-600 mb-4">Planes Disponibles para Compra</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {plans.length === 0 ? (
                        <p className="text-gray-500 italic">No hay planes registrados.</p>
                    ) : (
                        plans.map((plan) => (
                            <div key={plan.id} className="p-4 border border-indigo-200 rounded-lg shadow-sm hover:shadow-md transition duration-150 bg-indigo-50 flex flex-col justify-between">
                                <div>
                                    <p className="text-lg font-bold text-indigo-800 flex items-center"><CheckCircle className="inline w-5 h-5 mr-2 text-green-500"/>{plan.name}</p>
                                    <p className="text-2xl font-extrabold text-green-600 my-1">${plan.price}</p>
                                    <p className="text-xs text-gray-500">ID: {plan.id}</p>
                                </div>
                                <button
                                    onClick={() => handlePlanPurchase(plan.id)}
                                    disabled={!userId}
                                    className={`mt-3 px-4 py-2 text-white font-semibold rounded-lg transition duration-200 ${userId
                                        ? 'bg-indigo-600 hover:bg-indigo-700'
                                        : 'bg-gray-400 cursor-not-allowed'
                                        }`}
                                >
                                    {userId ? 'Comprar Ahora' : 'Inicia Sesión para Comprar'}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );

    // --- RENDERIZADO PRINCIPAL ---

    const renderContent = () => {
        switch (activeTab) {
            case 'appointments':
                // Si la pestaña es Citas, verifica la autenticación.
                return userId ? <AppointmentsSection /> : <div className='mt-10'><AuthSection /></div>;
            case 'plans':
                return <PlansSection />;
            case 'auth':
            default:
                return <AuthSection />;
        }
    };

    const NavButton = ({ tab, icon: Icon, label }) => (
        <button
            onClick={() => setActiveTab(tab)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-full transition duration-300 ${activeTab === tab
                ? 'bg-white text-indigo-700 shadow-md font-bold'
                : 'text-indigo-200 hover:bg-indigo-700 hover:text-white'
                }`}
        >
            <Icon className="w-5 h-5" />
            <span className="hidden sm:inline">{label}</span>
        </button>
    );

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-100 to-purple-100 font-sans p-4 sm:p-8">
            {/* Encabezado y Navegación */}
            <header className="mb-8 bg-indigo-600 p-4 rounded-xl shadow-xl flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0 sticky top-4 z-10">
                <h1 className="text-2xl font-bold text-white flex items-center">
                    <Home className="mr-3 w-6 h-6" />
                    Dashboard de Microservicios
                </h1>
                <nav className="flex space-x-2 sm:space-x-4">
                    <NavButton tab="auth" icon={LogIn} label="Auth" />
                    <NavButton tab="appointments" icon={Calendar} label="Citas" />
                    <NavButton tab="plans" icon={DollarSign} label="Planes" />
                </nav>
            </header>

            {/* Mensajes del Sistema */}
            {message && (
                <div className={`p-4 mb-6 rounded-lg shadow-md flex items-center ${message.includes('Error') ? 'bg-red-100 border border-red-400 text-red-700' : 'bg-green-100 border border-green-400 text-green-700'}`}>
                    <Info className="w-5 h-5 mr-2" />
                    <p className="font-medium">{message}</p>
                </div>
            )}

            {/* Estado de Autenticación */}
            <div className="mb-8 p-4 bg-indigo-50 border-l-4 border-indigo-500 rounded-lg shadow-inner flex justify-between items-center flex-wrap gap-4">
                {userId ? (
                    <>
                        <p className="font-semibold text-indigo-800">
                            Conectado como: <span className="font-mono text-sm break-all">{userId}</span>
                        </p>
                        <button
                            onClick={handleLogout}
                            className="px-4 py-2 bg-red-500 text-white text-sm font-semibold rounded-lg hover:bg-red-600 transition duration-200"
                        >
                            Cerrar Sesión
                        </button>
                    </>
                ) : (
                    <p className="font-semibold text-gray-700">No autenticado. Por favor, inicie sesión.</p>
                )}
            </div>

            {/* Contenido Dinámico */}
            <div className="flex justify-center">
                <div className="w-full max-w-4xl">
                    {renderContent()}
                </div>
            </div>
        </div>
    );
};

export default App;