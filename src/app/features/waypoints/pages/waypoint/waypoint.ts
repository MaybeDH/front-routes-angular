import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateClientDto } from '../../../../models/waypoint.model';
import { WaypointService } from '../../services/waypoints.service';
import { catchError, of, tap } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-waypoint',
  imports: [ReactiveFormsModule],
  templateUrl: './waypoint.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Waypoint {
  private readonly formBuilder = inject(FormBuilder);
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected form: FormGroup = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    address: ['', [Validators.required, Validators.minLength(5)]],
    latitude: [, [Validators.required]],
    longitude: [, [Validators.required]],
  });

  readonly waypointId = input.required<string>();

  protected waypoint = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.waypointService.getById(params.id).pipe(
        tap(({ name, address, location }) => {
          this.form.patchValue({
            name: name,
            address: address,
            latitude: location.coordinates[1],
            longitude: location.coordinates[0],
          });
        }),
        catchError((error) => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  protected onSubmit() {
    if (this.form.invalid) {
      return;
    }

    const waypointId = this.waypointId();

    if (!waypointId || waypointId === '0') {
      this.saveWaypoint();
    } else {
      this.updateWaypoint(waypointId);
    }
  }

  protected goBack() {
    this.router.navigate(['/waypoints/search-waypoint'], { relativeTo: this.route });
  }

  private saveWaypoint() {
    const dto: CreateClientDto = {
      name: this.form.value['name'],
      address: this.form.value['address'],
      latitude: Number(this.form.value['latitude']),
      longitude: Number(this.form.value['longitude']),
    };

    this.waypointService.save(dto).subscribe((response) => {
      this.goBack();
      console.log('Waypoint saved successfully', response);
    });
  }

  private updateWaypoint(id: string) {
    const dto: CreateClientDto = {
      name: this.form.value['name'],
      address: this.form.value['address'],
      latitude: Number(this.form.value['latitude']),
      longitude: Number(this.form.value['longitude']),
    };

    this.waypointService.update(id, dto).subscribe((response) => {
      console.log('Waypoint updated successfully', response);
      this.goBack();
    });
  }
}
