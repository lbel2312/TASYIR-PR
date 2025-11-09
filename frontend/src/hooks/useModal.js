import { useState, useCallback } from 'react';

export const useModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('success'); // 'success' | 'error' | 'info'
  const [buttonText, setButtonText] = useState('');
  const [onButtonClick, setOnButtonClick] = useState(null);

  const showModal = useCallback(({
    title: modalTitle,
    message: modalMessage,
    type: modalType = 'success',
    buttonText: modalButtonText,
    onButtonClick: modalOnButtonClick
  }) => {
    setTitle(modalTitle);
    setMessage(modalMessage);
    setType(modalType);
    setButtonText(modalButtonText);
    setOnButtonClick(modalOnButtonClick);
    setIsOpen(true);
  }, []);

  const hideModal = useCallback(() => {
    setIsOpen(false);
    setTitle('');
    setMessage('');
    setType('success');
    setButtonText('');
    setOnButtonClick(null);
  }, []);

  return {
    isOpen,
    title,
    message,
    type,
    buttonText,
    onButtonClick,
    showModal,
    hideModal
  };
};
