import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from "../../shared/components/layout/sidebar/sidebar";
import { Header } from "../../shared/components/layout/header/header";

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, Sidebar, Header],
  templateUrl: './admin-layout.html',
})
export class AdminLayout { }
