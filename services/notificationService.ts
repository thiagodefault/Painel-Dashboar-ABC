
export const notificationService = {
  sendEmail: async (to: string, subject: string, body: string) => {
    try {
      const response = await fetch('/update/api/send_email.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to, subject, body }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao enviar e-mail');
      }
      return data;
    } catch (error) {
      console.error('Email notification error:', error);
      throw error;
    }
  }
};
