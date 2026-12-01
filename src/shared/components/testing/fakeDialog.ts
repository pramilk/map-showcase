/** jsdom has the dialog element but not its methods; this gives it enough of them for tests. */
export function fakeDialog(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
}
