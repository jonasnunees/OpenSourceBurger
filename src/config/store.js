// Fonte única dos dias e intervalos de atendimento.
const regularHours = { opens: "18:00", closes: "23:59" };
export const serviceHours = [
  { day: "Segunda-feira", hours: null },
  { day: "Terça-feira", hours: regularHours },
  { day: "Quarta-feira", hours: regularHours },
  { day: "Quinta-feira", hours: regularHours },
  { day: "Sexta-feira", hours: regularHours },
  { day: "Sábado", hours: regularHours },
  { day: "Domingo", hours: regularHours },
];
export const whatsappPhone = "5522981104103";
export const whatsappOrderUrl = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent("Olá! Gostaria de fazer um pedido.")}`;
