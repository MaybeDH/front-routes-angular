import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
} from '@angular/core';

export type RtAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'rt-avatar',
  standalone: true,
  template: `
    <div [class]="avatarClasses()" [attr.aria-label]="alt() || name()">
      @if (src()) {
        <img [src]="src()" [alt]="alt() || name()" class="rt-avatar__img" />
      } @else {
        <span class="rt-avatar__initials" aria-hidden="true">{{ initials() }}</span>
      }
    </div>
  `,
  styleUrl: './rt-avatar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtAvatar {
  readonly src = input<string>('');
  readonly alt = input<string>('');
  readonly name = input<string>('');
  readonly size = input<RtAvatarSize>('md');

  protected readonly initials = computed(() => {
    const n = this.name();
    if (!n) return '?';
    const parts = n.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0][0].toUpperCase();
  });

  protected readonly avatarClasses = computed(() => {
    return `rt-avatar rt-avatar--${this.size()}`;
  });
}
