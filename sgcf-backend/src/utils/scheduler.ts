import * as schedulerService from "../services/scheduler.service";
import { markOverdueDueItems } from "../services/dueItem.service";
import { invalidateDashboardCache } from "../services/dashboard.service";
import { logger } from "./logger";

export class Scheduler {
  private jobs: Map<string, NodeJS.Timeout> = new Map();

  private schedulerRunning = false;

  get isRunning(): boolean {
    return this.schedulerRunning;
  }

  getJobKeys(): string[] {
    return [...this.jobs.keys()];
  }

  start(): void {
    if (this.schedulerRunning) {
      return;
    }
    this.schedulerRunning = true;
    logger.info("Scheduler starting...");

    this.registerJob(
      "mark-overdue-due-items",
      async () => {
        const count = await markOverdueDueItems();
        if (count > 0) {
          invalidateDashboardCache();
          logger.info(`Marked ${count} due items as overdue`);
        }
      },
      3600000,
      true
    );

    this.registerJob(
      "mark-overdue-invoices",
      async () => {
        const count = await schedulerService.markOverdueInvoices();
        if (count > 0) {
          invalidateDashboardCache();
          logger.info(`Marked ${count} invoices as overdue`);
        }
      },
      21600000,
      true
    );

    this.registerMidnightJob("fiscal-year-rollover", async () => {
      const result = await schedulerService.generateNewYearDueItems();
      invalidateDashboardCache();
      logger.info("Fiscal year rollover complete", result);
    });

    this.registerJob(
      "cleanup-stale-ai-requests",
      async () => {
        const count = await schedulerService.cleanupStaleAIRequests();
        if (count > 0) {
          logger.info(`Cleaned up ${count} stale AI requests`);
        }
      },
      86400000,
      false
    );

    this.registerTimeJob(
      "send-overdue-reminders",
      async () => {
        const { sendOverdueReminders } = await import("../services/notification.service");
        const result = await sendOverdueReminders();
        logger.info("Overdue reminders sent", result);
      },
      9
    );

    logger.info("Scheduler started with 5 jobs");
  }

  stop(): void {
    this.jobs.forEach((timer, name) => {
      clearInterval(timer);
      clearTimeout(timer);
      logger.info(`Scheduler job stopped: ${name}`);
    });
    this.jobs.clear();
    this.schedulerRunning = false;
    logger.info("Scheduler stopped");
  }

  private registerJob(
    name: string,
    fn: () => Promise<void>,
    intervalMs: number,
    runImmediately = false
  ): void {
    const wrappedFn = async (): Promise<void> => {
      logger.debug(`Scheduler job starting: ${name}`);
      try {
        await fn();
        logger.debug(`Scheduler job completed: ${name}`);
      } catch (err: unknown) {
        logger.error(`Scheduler job failed: ${name}`, { err });
      }
    };

    if (runImmediately) {
      const initTimeout = setTimeout(() => {
        void wrappedFn();
      }, 5000);
      this.jobs.set(`${name}-init`, initTimeout);
    }

    const interval = setInterval(() => {
      void wrappedFn();
    }, intervalMs);
    this.jobs.set(name, interval);
  }

  private getMsUntilHour(targetHourUTC: number): number {
    const now = new Date();
    const next = new Date(now.getTime());
    next.setUTCHours(targetHourUTC, 0, 0, 0);
    if (next.getTime() <= now.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.getTime() - now.getTime();
  }

  private registerTimeJob(name: string, fn: () => Promise<void>, targetHourUTC: number): void {
    const msUntil = this.getMsUntilHour(targetHourUTC);

    const wrappedFn = async (): Promise<void> => {
      logger.debug(`Scheduled time job starting: ${name}`);
      try {
        await fn();
      } catch (err: unknown) {
        logger.error(`Scheduled time job failed: ${name}`, { err });
      }
    };

    const firstTimeout = setTimeout(() => {
      void wrappedFn().finally(() => {
        const daily = setInterval(() => {
          void wrappedFn();
        }, 86400000);
        this.jobs.set(name, daily);
      });
    }, msUntil);

    this.jobs.set(`${name}-init`, firstTimeout);
    logger.info(
      `Time job '${name}' (${String(targetHourUTC).padStart(2, "0")}:00 UTC) scheduled in ${Math.round(msUntil / 60000)} minutes`
    );
  }

  private registerMidnightJob(name: string, fn: () => Promise<void>): void {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setUTCHours(24, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    const wrappedFn = async (): Promise<void> => {
      logger.debug(`Midnight job starting: ${name}`);
      try {
        await fn();
      } catch (err: unknown) {
        logger.error(`Midnight job failed: ${name}`, { err });
      }
    };

    const firstTimeout = setTimeout(() => {
      void wrappedFn().finally(() => {
        const daily = setInterval(() => {
          void wrappedFn();
        }, 86400000);
        this.jobs.set(name, daily);
      });
    }, msUntilMidnight);

    this.jobs.set(`${name}-init`, firstTimeout);
    logger.info(`Midnight job '${name}' scheduled in ${Math.round(msUntilMidnight / 60000)} minutes`);
  }
}
