import { prisma } from "../../lib/prisma";

const DEFAULT_AGENDA_TIMEZONE = process.env.AGENDA_TIMEZONE || "America/Sao_Paulo";
const NOTIFICATION_LEAD_MINUTES = 15;
const NOTIFICATION_GRACE_MINUTES = -5;

/**
 * Converte data (YYYY-MM-DD) e hora (HH:mm) no fuso horário da agenda para Date UTC exato,
 * evitando desvios quando o servidor roda em UTC (ex: Render) e os usuários estão no Brasil.
 */
export function parseAgendaEventDateTime(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_AGENDA_TIMEZONE
): Date | null {
  const dateParts = dateStr.trim().split("-").map(Number);
  const timeParts = timeStr.trim().split(":").map(Number);

  if (dateParts.length !== 3 || timeParts.length < 2) return null;

  const [year, month, day] = dateParts;
  const [hours, minutes] = timeParts;

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes)
  ) {
    return null;
  }

  const utcGuess = Date.UTC(year, month - 1, day, hours, minutes, 0, 0);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(utcGuess));
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? NaN);

  const tzHour = getPart("hour") % 24;
  const tzAsUtc = Date.UTC(
    getPart("year"),
    getPart("month") - 1,
    getPart("day"),
    tzHour,
    getPart("minute"),
    getPart("second")
  );

  if (Number.isNaN(tzAsUtc)) return null;

  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs);
}

export function isWithinNotificationWindow(eventDateTime: Date, now: Date): boolean {
  const diffInMinutes = (eventDateTime.getTime() - now.getTime()) / (1000 * 60);
  return diffInMinutes <= NOTIFICATION_LEAD_MINUTES && diffInMinutes >= NOTIFICATION_GRACE_MINUTES;
}

export async function checkUpcomingAgendaMeetings(): Promise<void> {
  try {
    const now = new Date();

    // Busca eventos com funcionário atribuído, não finalizados e que ainda não notificaram
    const pendingEvents = await prisma.agendaEvent.findMany({
      where: {
        completed: false,
        notificationSent: false,
        employeeId: {
          not: null,
        },
      },
      include: {
        employee: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (pendingEvents.length === 0) return;

    for (const event of pendingEvents) {
      if (!event.employeeId || !event.date || !event.time) continue;

      const eventDateTime = parseAgendaEventDateTime(event.date, event.time);
      if (!eventDateTime) continue;

      // Notifica se faltar 15 minutos ou menos (com tolerância de até 5 minutos após o início)
      if (isWithinNotificationWindow(eventDateTime, now)) {
        // Cria a notificação para o funcionário responsável
        await prisma.notification.create({
          data: {
            userId: event.employeeId,
            title: "Lembrete de Reunião (em 15 min)",
            message: `Você tem a reunião "${event.title}" agendada para às ${event.time}. Prepare-se!`,
            read: false,
          },
        });

        // Marca como notificado no evento para não duplicar
        await prisma.agendaEvent.update({
          where: { id: event.id },
          data: { notificationSent: true },
        });

        console.log(
          `[Agenda Notification] Notificação enviada para ${event.employee?.name} sobre o evento "${event.title}" (${event.time})`
        );
      }
    }
  } catch (err) {
    console.error("[Agenda Notification Job] Erro ao verificar lembretes de agenda:", err);
  }
}

let jobInterval: NodeJS.Timeout | null = null;

export function startAgendaNotificationJob(): void {
  if (jobInterval) return;

  // Executa imediatamente na inicialização
  checkUpcomingAgendaMeetings();

  // Executa a cada 30 segundos
  jobInterval = setInterval(checkUpcomingAgendaMeetings, 30 * 1000);
  console.log("[Agenda Notification Job] Worker de monitoramento de reuniões (15 min) iniciado.");
}

export function stopAgendaNotificationJob(): void {
  if (jobInterval) {
    clearInterval(jobInterval);
    jobInterval = null;
    console.log("[Agenda Notification Job] Worker finalizado.");
  }
}

