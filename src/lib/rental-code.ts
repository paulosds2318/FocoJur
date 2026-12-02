/** Contrato de locação: três letras da loja, seis dígitos e o ano (POA004871-26). */
export const isContractCode = (s: string) => /^[A-Z]{3}\d{6}-\d{2}$/.test(s.trim().toUpperCase());
/** Reserva (objetos sem contrato: 404, no show, overbooking, cancelamento de reserva): R, sete dígitos e o ano (R0040623-26). */
export const isReservationCode = (s: string) => /^R\d{7}-\d{2}$/.test(s.trim().toUpperCase());
