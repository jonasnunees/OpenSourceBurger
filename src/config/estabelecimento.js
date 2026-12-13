// Centraliza informações do estabelecimento; não acessa elementos da página.
// Fonte única dos dias e intervalos de atendimento.
const regularHours = { opens: "18:00", closes: "23:59" };
export const storeLocation = {
  address: "Estr. do Boqueirão, Baleia, São Pedro da Aldeia - RJ",
};
// Codifica espaços e acentos do endereço para incluí-lo com segurança nos links do mapa.
const locationQuery = encodeURIComponent(storeLocation.address);
export const storeDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${locationQuery}`;
export const storeMapUrl = `https://www.google.com/maps?q=${locationQuery}&output=embed`;
// Cada dia usa o horário regular; null representa ausência de atendimento.
export const serviceHours = [
  { day: "Segunda-feira", hours: null },
  { day: "Terça-feira", hours: regularHours },
  { day: "Quarta-feira", hours: regularHours },
  { day: "Quinta-feira", hours: regularHours },
  { day: "Sexta-feira", hours: regularHours },
  { day: "Sábado", hours: regularHours },
  { day: "Domingo", hours: regularHours },
];
// O telefone usa apenas dígitos com país e DDD. O link preenche a mensagem, mas não a envia.
export const whatsappPhone = "5522981104103";
export const whatsappOrderUrl = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent("Olá! Gostaria de fazer um pedido.")}`;
