/**
 * Jump and duck are the only two inputs. `jumpPressed` is edge-triggered so
 * holding a key never turns into a second jump; the player owns buffering.
 */
export class InputState {
  jumpHeld = false;
  duckHeld = false;
  private jumpQueued = false;

  pressJump(): void {
    this.jumpHeld = true;
    this.jumpQueued = true;
  }

  releaseJump(): void {
    this.jumpHeld = false;
  }

  pressDuck(): void {
    this.duckHeld = true;
  }

  releaseDuck(): void {
    this.duckHeld = false;
  }

  consumeJump(): boolean {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  reset(): void {
    this.jumpHeld = false;
    this.duckHeld = false;
    this.jumpQueued = false;
  }
}
