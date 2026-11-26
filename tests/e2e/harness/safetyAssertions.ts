import { expect, vi } from 'vitest';

export class HeadlessSafetyGuard {
  private static alertSpy: any;
  private static confirmSpy: any;
  private static promptSpy: any;
  private static openSpy: any;
  private static focusSpy: any;

  public static install() {
    this.alertSpy = vi.fn();
    this.confirmSpy = vi.fn();
    this.promptSpy = vi.fn();
    this.openSpy = vi.fn();
    this.focusSpy = vi.fn();

    if (typeof window !== 'undefined') {
      window.alert = this.alertSpy;
      window.confirm = this.confirmSpy;
      window.prompt = this.promptSpy;
      window.open = this.openSpy;
      window.focus = this.focusSpy;
    }
  }

  public static reset() {
    this.alertSpy?.mockClear();
    this.confirmSpy?.mockClear();
    this.promptSpy?.mockClear();
    this.openSpy?.mockClear();
    this.focusSpy?.mockClear();
  }

  public static assertZeroDesktopInteractions() {
    if (this.alertSpy) {
      expect(this.alertSpy, 'window.alert was unexpectedly called in headless test').not.toHaveBeenCalled();
    }
    if (this.confirmSpy) {
      expect(this.confirmSpy, 'window.confirm was unexpectedly called in headless test').not.toHaveBeenCalled();
    }
    if (this.promptSpy) {
      expect(this.promptSpy, 'window.prompt was unexpectedly called in headless test').not.toHaveBeenCalled();
    }
    if (this.openSpy) {
      expect(this.openSpy, 'window.open was unexpectedly called in headless test').not.toHaveBeenCalled();
    }
    if (this.focusSpy) {
      expect(this.focusSpy, 'window.focus was unexpectedly called in headless test').not.toHaveBeenCalled();
    }
  }
}
