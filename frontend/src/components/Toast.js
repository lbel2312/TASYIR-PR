import React, { useEffect } from 'react';

const Toast = ({ isOpen, onClose, message, type = 'success', duration = 3000 }) => {
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      onClose && onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [isOpen, duration, onClose]);

  if (!isOpen) return null;

  const colorClasses = {
    success: 'bg-white text-gray-900 border border-green-200 shadow-lg dark:bg-gray-800 dark:text-white dark:border-green-700',
    info: 'bg-white text-gray-900 border border-blue-200 shadow-lg dark:bg-gray-800 dark:text-white dark:border-blue-700',
    warning: 'bg-white text-gray-900 border border-yellow-200 shadow-lg dark:bg-gray-800 dark:text-white dark:border-yellow-700',
    error: 'bg-white text-gray-900 border border-red-200 shadow-lg dark:bg-gray-800 dark:text-white dark:border-red-700'
  }[type] || 'bg-white text-gray-900 border border-gray-200 shadow-lg dark:bg-gray-800 dark:text-white dark:border-gray-700';

  const icon = {
    success: (
      <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    info: (
      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 20a8 8 0 100-16 8 8 0 000 16z" />
      </svg>
    ),
    warning: (
      <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M4.93 4.93l14.14 14.14" />
      </svg>
    ),
    error: (
      <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    )
  }[type];

  return (
    <div className="fixed top-6 right-6 z-[9999]">
      <div className={`rounded-xl px-5 py-4 flex items-start space-x-3 ${colorClasses}`}>
        <div className="flex-shrink-0 mt-0.5">
          {icon}
        </div>
        <div className="text-sm font-medium leading-5">
          {message}
        </div>
        <button
          onClick={onClose}
          className="ml-3 text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-100"
          aria-label="Close"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Toast;
