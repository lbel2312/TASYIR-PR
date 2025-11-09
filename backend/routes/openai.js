const express = require('express');
const router = express.Router();
const axios = require('axios');

router.post('/', async (req, res) => {
  const { message, userContext } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message requis' });
  }

  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini', // ou 'gpt-5' si ton compte le permet
        messages: [
          {
            role: 'system',
            content:
              'Tu es un assistant financier expert et clair. Tu analyses les revenus, dépenses et transactions et tu proposes des conseils personnalisés et précis.',
          },
          { role: 'user', content: message },
          ...(userContext || []),
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    res.json({ response: response.data.choices[0].message.content });
  } catch (error) {
    console.error('Erreur OpenAI:', error.response?.data || error.message);
    res.status(500).json({
      error: error.response?.data?.error?.message || 'Erreur OpenAI',
    });
  }
});

module.exports = router;
