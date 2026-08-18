/**
 * App.jsx — Root layout with sidebar and page routing.
 */
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import PatientView from './pages/PatientView';
import TherapistView from './pages/TherapistView';

export default function App() {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<PatientView />} />
          <Route path="/therapist" element={<TherapistView />} />
        </Routes>
      </main>
    </div>
  );
}
