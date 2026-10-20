/** Manual navigation must not compete with automatic cursor centring. */
export class TypewriterScroll {
  private navigating = false;

  navigate(): void {
    this.navigating = true;
  }

  write(): void {
    this.navigating = false;
  }

  get canCenter(): boolean {
    return !this.navigating;
  }

  shouldCenter(documentChanged: boolean, composing: boolean, externalNavigation = false): boolean {
    if (externalNavigation) return false;
    if (documentChanged) this.write();
    return documentChanged && !composing && this.canCenter;
  }
}
