import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { I18nProvider } from './i18n';
import Home from './components/Home';
import Register from './components/Register';
import Login from './components/Login';
import Questionnaire from './components/Questionnaire';
import Dashboard from './components/Dashboard';
import Goals from './components/Goals';
import EditExpenses from './components/EditExpenses';
import AddExpense from './components/AddExpense';
import UserProfile from './components/UserProfile';
import 'bootstrap/dist/css/bootstrap.min.css';
import './components/DynamicComponents.css';
import { initCompleteFrenchCalendar } from './utils/calendarLocalization';

function App() {
    // Initialiser la localisation française des calendriers
    useEffect(() => {
        initCompleteFrenchCalendar();
    }, []);

    return (
        <I18nProvider>
            <Router>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/questionnaire" element={<Questionnaire />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/goals" element={<Goals />} />
                    <Route path="/edit-expenses" element={<EditExpenses />} />
                    <Route path="/add-expense" element={<AddExpense />} />
                    <Route path="/profile" element={<UserProfile />} />
                </Routes>
            </Router>
        </I18nProvider>
    );
}

export default App;