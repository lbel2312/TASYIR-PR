import React, { useState, useEffect, useRef } from 'react';
import { useI18n } from '../i18n';

const FrenchDatePicker = ({ 
  value, 
  onChange, 
  min, 
  max, 
  required = false, 
  className = "",
  placeholder = "Sélectionner une date",
  id,
  name
}) => {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(value ? new Date(value) : null);
  const [currentMonth, setCurrentMonth] = useState(selectedDate ? selectedDate.getMonth() : new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(selectedDate ? selectedDate.getFullYear() : new Date().getFullYear());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const calendarRef = useRef(null);

  // Normaliser min/max en Date si fournis (YYYY-MM-DD ou Date)
  const toDate = (d) => {
    if (!d) return null;
    if (d instanceof Date) return d;
    try { return new Date(String(d)); } catch { return null; }
  };
  const minDate = toDate(min);
  const maxDate = toDate(max);

  // Fermer le calendrier quand on clique à l'extérieur
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (calendarRef.current && !calendarRef.current.contains(event.target)) {
        setIsOpen(false);
        setShowMonthPicker(false);
      }
    };

    if (isOpen) {
      // Utiliser un délai pour éviter la fermeture immédiate
      setTimeout(() => {
        document.addEventListener('click', handleClickOutside);
      }, 100);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [isOpen]);

  // Noms des mois en français
  const months = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];

  // Noms des jours en français
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  const formatDate = (date) => {
    if (!date) return '';
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleDateSelect = (date) => {
    // Empêcher la sélection si en dehors des bornes
    if ((minDate && date < new Date(minDate.toDateString())) || (maxDate && date > new Date(maxDate.toDateString()))) {
      return;
    }
    setSelectedDate(date);
    setIsOpen(false);
    if (onChange) {
      onChange({
        target: {
          name: name,
          value: date.toISOString().split('T')[0]
        }
      });
    }
  };

  const handleToday = () => {
    const today = new Date();
    handleDateSelect(today);
  };

  const handleClear = () => {
    setSelectedDate(null);
    setIsOpen(false);
    if (onChange) {
      onChange({
        target: {
          name: name,
          value: ''
        }
      });
    }
  };

  const generateCalendar = () => {
    const today = new Date();
    
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    const days = [];
    const currentDate = new Date(startDate);
    
    for (let i = 0; i < 42; i++) {
      const isCurrentMonth = currentDate.getMonth() === currentMonth;
      const isToday = currentDate.toDateString() === today.toDateString();
      const isSelected = selectedDate && currentDate.toDateString() === selectedDate.toDateString();
      const isBeforeMin = minDate ? currentDate < new Date(minDate.toDateString()) : false;
      const isAfterMax = maxDate ? currentDate > new Date(maxDate.toDateString()) : false;
      const isDisabled = isBeforeMin || isAfterMax;
      
      days.push({
        date: new Date(currentDate),
        isCurrentMonth,
        isToday,
        isSelected,
        isDisabled
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return days;
  };

  const navigateMonth = (direction) => {
    let newMonth = currentMonth + direction;
    let newYear = currentYear;
    
    if (newMonth < 0) {
      newMonth = 11;
      newYear--;
    } else if (newMonth > 11) {
      newMonth = 0;
      newYear++;
    }
    
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
  };

  const navigateYear = (direction) => {
    setCurrentYear(currentYear + direction);
  };

  const selectMonth = (month) => {
    setCurrentMonth(month);
    setShowMonthPicker(false);
  };

  const selectYear = (year) => {
    setCurrentYear(year);
    setShowYearPicker(false);
    // Ne pas fermer le calendrier - permettre la sélection du mois ensuite
  };

  return (
    <div className="relative">
      {/* Input de date */}
      <input
        type="text"
        id={id}
        name={name}
        value={selectedDate ? formatDate(selectedDate) : ''}
        readOnly
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 cursor-pointer ${className}`}
        placeholder={placeholder}
        required={required}
      />
      
      {/* Icône de calendrier */}
      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </div>

      {/* Calendrier compact */}
      {isOpen && (
        <div ref={calendarRef} className="absolute top-full left-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-50 w-72">
          {/* En-tête compact avec navigation d'année */}
          <div className="flex items-center justify-between p-3 border-b border-gray-200">
            {/* Navigation mois */}
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateMonth(-1);
                }}
                className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                title="Mois précédent"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowMonthPicker(!showMonthPicker);
                }}
                className="text-sm font-semibold text-gray-900 hover:text-blue-600 transition-colors px-2 py-1 rounded hover:bg-gray-100"
                title="Sélectionner le mois"
              >
                {months[currentMonth]}
              </button>
              
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateMonth(1);
                }}
                className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                title="Mois suivant"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            
            {/* Navigation année */}
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateYear(-1);
                }}
                className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                title="Année précédente"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowYearPicker(!showYearPicker);
                }}
                className="text-sm font-semibold text-gray-900 hover:text-blue-600 transition-colors px-2 py-1 rounded hover:bg-gray-100"
                title="Sélectionner l'année"
              >
                {currentYear}
              </button>
              
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateYear(1);
                }}
                className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                title="Année suivante"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>

          {/* Sélecteur de mois - Compact */}
          {showMonthPicker && (
            <div className="p-3 border-b border-gray-200 bg-gray-50">
              <div className="grid grid-cols-4 gap-1">
                {months.map((month, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      selectMonth(index);
                    }}
                    className={`px-2 py-1.5 text-xs rounded transition-colors ${
                      index === currentMonth 
                        ? 'bg-blue-600 text-white font-semibold' 
                        : 'bg-white text-gray-700 hover:bg-blue-50 hover:text-blue-700'
                    }`}
                  >
                    {month.substring(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sélecteur d'année - Liste étendue (2000-2100) */}
          {showYearPicker && (
            <div className="p-3 border-b border-gray-200 bg-gray-50 max-h-64 overflow-y-auto">
              <div className="space-y-3">
                {/* Barre de recherche d'année */}
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    placeholder="Rechercher une année..."
                    min="2000"
                    max="2100"
                    className="flex-1 px-3 py-2 text-xs border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    onChange={(e) => {
                      const year = parseInt(e.target.value);
                      if (year >= 2000 && year <= 2100) {
                        setCurrentYear(year);
                        generateCalendar();
                      }
                    }}
                  />
                </div>
                
                
                {/* Liste des années (2000-2100) */}
                <div className="grid grid-cols-5 gap-1 max-h-48 overflow-y-auto">
                  {Array.from({ length: 101 }, (_, i) => 2000 + i).map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        selectYear(year);
                      }}
                      className={`px-2 py-1.5 text-xs rounded transition-colors ${
                        year === currentYear 
                          ? 'bg-blue-600 text-white font-semibold' 
                          : 'bg-white text-gray-700 hover:bg-blue-50 hover:text-blue-700'
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Jours de la semaine - Compact */}
          <div className="grid grid-cols-7 gap-0.5 p-2">
            {days.map(day => (
              <div key={day} className="text-center text-xs font-medium text-gray-500 py-1">
                {day}
              </div>
            ))}
          </div>

          {/* Grille des dates - Compact */}
          <div className="grid grid-cols-7 gap-0.5 p-2">
            {generateCalendar().map((day, index) => (
              <button
                key={index}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!day.isDisabled && day.isCurrentMonth) {
                    handleDateSelect(day.date);
                  }
                }}
                className={`
                  p-1.5 text-xs rounded transition-colors
                  ${!day.isCurrentMonth ? 'text-gray-300 cursor-default' : (day.isDisabled ? 'text-gray-300 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100 cursor-pointer')}
                  ${day.isToday ? 'bg-blue-100 text-blue-700 font-semibold' : ''}
                  ${day.isSelected ? 'bg-green-500 text-white font-semibold' : ''}
                `}
              >
                {day.date.getDate()}
              </button>
            ))}
          </div>

          {/* Boutons d'action - Compact */}
          <div className="flex justify-between p-2 border-t border-gray-200">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleClear();
              }}
              className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded transition-colors"
            >
              Effacer
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleToday();
              }}
              className="px-3 py-1.5 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
            >
              Aujourd'hui
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FrenchDatePicker;
