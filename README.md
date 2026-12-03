<!-- Improved compatibility of back to top link: See: https://github.com/othneildrew/Best-README-Template/pull/73 -->

<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->

[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]

<!-- PROJECT LOGO -->

<br />
<div align="center">

  <a href="https://github.com/derzpagusti/Playstation-Rental-Project">
    <img src="public/assets/img/favicon.svg" alt="NovaPS Logo" width="80" height="80">
  </a>

  <h3 align="center">NovaPS</h3>

  <p align="center">
    PlayStation Rental Management System
    <br />
    A web-based platform for managing PlayStation reservations,
    payments, inventory, and rental operations.
    <br />
    <br />
    <a href="#screenshots">
      <strong>Explore the application »</strong>
    </a>
    <br />
    <br />
    <a href="https://github.com/derzpagusti/Playstation-Rental-Project/issues/new">
      Report Bug
    </a>
    &middot;
    <a href="https://github.com/derzpagusti/Playstation-Rental-Project/issues/new">
      Request Feature
    </a>
  </p>

</div>


<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
        <li><a href="#key-features">Key Features</a></li>
      </ul>
    </li>
    <li><a href="#screenshots">Screenshots</a></li>
    <li><a href="#system-architecture">System Architecture</a></li>
    <li><a href="#database-design">Database Design</a></li>
    <li><a href="#project-structure">Project Structure</a></li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#contact">Contact Us</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>




<!-- ABOUT THE PROJECT -->
## About The Project

NovaPS is a web-based PlayStation rental management system
developed as part of a third-semester Project-Based Learning
(PBL) program in Business Information Systems.

The application is designed to simplify PlayStation 3 and
PlayStation 4 rental operations, from console reservations
and payment verification to delivery tracking, rental
extensions, and device returns.

NovaPS implements a native PHP architecture with
Server-Side Rendering (SSR) and AJAX, supported by
PostgreSQL for relational data management and
Supabase Storage for private document storage.

This project integrates three academic subjects:

- UI/UX Design
- Web Programming
- Advanced Databases

<p align="right">(<a href="#readme-top">back to top</a>)</p>


### Built With

[![PHP][PHP-shield]][PHP-url]
[![HTML5][HTML-shield]][HTML-url]
[![CSS3][CSS-shield]][CSS-url]
[![Tailwind CSS][Tailwind-shield]][Tailwind-url]
[![JavaScript][JavaScript-shield]][JavaScript-url]
[![PostgreSQL][PostgreSQL-shield]][PostgreSQL-url]
[![Supabase][Supabase-shield]][Supabase-url]
[![SweetAlert2][SweetAlert-shield]][SweetAlert-url]
[![Docker][Docker-shield]][Docker-url]
[![Microsoft Azure][Azure-shield]][Azure-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>


### Key Features

#### Customer Portal

- Customer registration and authentication
- Profile and identity document management
- Password recovery using a security PIN
- PlayStation 3 and PlayStation 4 reservations
- Device availability checking
- Cash and QRIS payment methods
- Payment proof submission
- Order status tracking
- Order progress timeline
- Live rental countdown and progress bar
- Rental extension requests and payment
- Rental extension history
- Printable transaction receipts

#### Admin Portal

- Operational dashboard and revenue summaries
- Customer management
- Identity document verification
- Payment verification and rejection
- Order and delivery management
- PlayStation inventory management
- Automatic device serial number generation
- Rental duration monitoring
- Rental extension approval and rejection
- Overdue rental and late fee management
- Device return management

#### System and Security

- PHP session-based authentication
- Role-based access control
- Server-Side Rendering (SSR)
- AJAX-based user interactions
- Server-side input validation
- Password and recovery PIN hashing
- Private document storage
- Database transactions
- Rental availability and schedule conflict checking

<p align="right">(<a href="#readme-top">back to top</a>)</p>



## Screenshots

### Customer Portal

| Homepage |
| :---: |
| ![Homepage](docs/screenshots/homepage.png) |

| Order Form | Order Summary |
| :---: | :---: |
| ![Order Form](docs/screenshots/order-form.png) | ![Order Summary](docs/screenshots/order-form2.png) |

| Order Detail | Time Remaining |
| :---: | :---: |
| ![Order Detail](docs/screenshots/order-detail.png) | ![Time Remaining](docs/screenshots/time-remaining.png) |

| My Profile | Receipt |
| :---: | :---: |
| ![My Profile](docs/screenshots/my-profile.png) | ![Receipt](docs/screenshots/receipt.png) |

### Admin Portal

| Dashboard |
| :---: |
| ![Dashboard](docs/screenshots/admin-dashboard.png) |

| Order Management |
| :---: |
| ![Orders](docs/screenshots/admin-orders.png) |

| Unit Management | Unit Details |
| :---: | :---: |
| ![Unit Management](docs/screenshots/admin-units.png) | ![Unit Details](docs/screenshots/admin-units2.png) |

<p align="right">(<a href="#readme-top">back to top</a>)</p>



## System Architecture


![SystemArchitecture](docs/screenshots/system-architecture.png)


### Architecture Components

| Component | Description |
| --- | --- |
| Presentation Layer | PHP-rendered pages, HTML, CSS, JavaScript, and reusable UI components. |
| Application Layer | Authentication, authorization, business logic, validation, and API endpoints. |
| Database Layer | PostgreSQL relational database accessed through PHP PDO. |
| Storage Layer | Supabase private storage for identity documents and payment proofs. |
| Web Server | Serves the application through the `public/` document root. |

### Architectural Characteristics

- Native PHP without a backend framework.
- Server-Side Rendering for initial page generation.
- AJAX for asynchronous data requests and user interactions.
- Session-based authentication and role-based access control.
- Reusable PHP functions and UI components.
- PostgreSQL database transactions and constraints.
- Private document storage with server-side access.
- Separation of application files from the public web root.
- Deployment support through Docker and Azure App Service.

<p align="right">(<a href="#readme-top">back to top</a>)</p>





<!-- DATABASE DESIGN -->

## Database Design

NovaPS uses PostgreSQL as its relational database management
system. The database consists of six main tables and one
database view, designed to manage customer accounts,
PlayStation inventory, bookings, payments, rental operations,
and rental extensions.

### Entity Relationship Diagram

![SystemArchitecture](docs/screenshots/pdm.png)


### Database Tables

| Table | Description |
| --- | --- |
| `users` | Stores customer, admin, and owner accounts, authentication data, and identity verification information. |
| `device` | Stores PlayStation inventory, device categories, serial numbers, daily rental prices, and operational status. |
| `booking` | Stores customer reservations, delivery information, fulfillment status, and booking history. |
| `payment` | Stores booking payment methods, payment status, proof of payment, and verification timestamps. |
| `rental` | Stores individual rented devices, rental duration, pricing snapshots, return information, and late fee payment records. |
| `rental_extension` | Stores rental extension requests, additional rental days, payment proofs, and administrative decisions. |

### Database Relationships

| Relationship | Cardinality | Description |
| --- | --- | --- |
| Users - Booking (Customer) | One-to-Many | A customer can place multiple bookings. |
| Users - Booking (Staff) | Optional One-to-Many | A staff member can manage multiple bookings. A booking may not have an assigned staff member yet. |
| Booking - Payment | One-to-Zero-or-One | Each booking can have at most one initial payment record. |
| Booking - Rental | One-to-Many | A booking can contain multiple rented devices. |
| Device - Rental | One-to-Many | A device can appear in multiple rental records over time. |
| Rental - Rental Extension | One-to-Many | A rental can have multiple extension requests. |
| Users - Rental Extension | Optional One-to-Many | An admin or owner can review multiple extension requests. |

### Database View

NovaPS uses the `v_rental` database view to calculate
derived rental attributes dynamically.

```sql
CREATE VIEW v_rental
WITH (security_invoker = true) AS
    SELECT
        r.*,
        start_time
            + duration_hours * INTERVAL '1 hour'
            AS end_time,

        ((duration_hours / 24.0) * price_per_day)
            ::NUMERIC(12, 2)
            AS total_cost

    FROM rental r;
```

| Derived Attribute | Description |
| --- | --- |
| `end_time` | Calculated rental deadline based on the rental start time and duration. |
| `total_cost` | Calculated rental cost based on the duration and daily rental price. |

The view prevents redundant storage of calculated values
and keeps rental deadlines and costs consistent whenever
an approved rental extension changes the rental duration.

### Database Normalization

The database is designed with Third Normal Form (3NF)
principles to reduce redundancy and maintain data integrity.

The main normalization considerations include:

- Separation of user accounts and booking records.
- Separation of device inventory and rental transactions.
- Separation of booking and payment information.
- Separation of rental extension history from rental records.
- Calculation of derived attributes through a database view.
- Preservation of historical rental prices using price snapshots.
- Preservation of booking delivery addresses using address snapshots.

### Data Integrity

The database implements several mechanisms to maintain
consistent and reliable data:

- Primary Key constraints.
- Foreign Key constraints.
- Unique constraints and indexes.
- NOT NULL constraints.
- CHECK constraints for valid statuses and rental durations.
- Composite uniqueness for booking and device combinations.
- Partial unique index for active rental extension requests.
- Transaction-based booking and payment processing.

### Database Migrations

The database schema is versioned through SQL migration
files located in the `database/migrations/` directory.

| Migration | Purpose |
| --- | --- |
| `001_create_users.sql` | Creates the user account table. |
| `002_create_device.sql` | Creates the PlayStation inventory table. |
| `003_create_booking.sql` | Creates the booking table. |
| `004_create_payment.sql` | Creates the payment table. |
| `005_create_rental.sql` | Creates the rental table and `v_rental` view. |
| `006_create_rental_extension.sql` | Creates the rental extension table. |

<p align="right">(<a href="#readme-top">back to top</a>)</p>




<!-- PROJECT STRUCTURE -->

## Project Structure

```text
Playstation-Rental-Project/
│
├── app/
│   ├── config/                    # Database and environment configuration
│   │   ├── db.php
│   │   └── env.php
│   │
│   ├── functions/                 # Reusable business logic and database queries
│   │   ├── bookings.php
│   │   ├── customers.php
│   │   └── devices.php
│   │
│   ├── includes/                  # Core application utilities
│   │   ├── assets.php
│   │   ├── auth.php
│   │   ├── bootstrap.php
│   │   ├── helpers.php
│   │   ├── recovery.php
│   │   ├── response.php
│   │   └── storage.php
│   │
│   └── partials/                  # Reusable UI components
│       ├── admin-layout.php
│       ├── auth-navbar.php
│       ├── back-button.php
│       ├── footer.php
│       ├── navbar.php
│       └── popup-assets.php
│
├── database/
│   ├── migrations/                # Database schema definitions
│   │   ├── 001_create_users.sql
│   │   ├── 002_create_device.sql
│   │   ├── 003_create_booking.sql
│   │   ├── 004_create_payment.sql
│   │   ├── 005_create_rental.sql
│   │   └── 006_create_rental_extension.sql
│   │
│   ├── seeders/                   # Initial and demonstration data
│   │   ├── demo-seeders/
│   │   └── 002_seed_device.sql
│   │
│   ├── migrate.php                # Database migration runner
│   └── reset.sql                  # Database reset script
│
├── docs/
│   └── screenshots/               # Application screenshots
│
├── public/                        # Public web root
│   ├── admin/                     # Server-rendered admin pages
│   │   ├── dashboard.php
│   │   ├── login.php
│   │   ├── orders.php
│   │   ├── time-remaining.php
│   │   ├── units.php
│   │   └── users.php
│   │
│   ├── api/                       # PHP API endpoints
│   │   ├── admin/
│   │   │   ├── bookings/
│   │   │   ├── devices/
│   │   │   ├── rentals/
│   │   │   └── users/
│   │   ├── auth/
│   │   ├── bookings/
│   │   ├── devices/
│   │   ├── me/
│   │   ├── pricing/
│   │   └── rentals/
│   │
│   ├── assets/                    # Static application resources
│   │   ├── css/
│   │   ├── img/
│   │   ├── js/
│   │   │   └── shared/
│   │   └── vendor/
│   │       └── sweetalert2/
│   │
│   ├── pages/                     # Server-rendered customer pages
│   │   ├── account.php
│   │   ├── forgot-password.php
│   │   ├── login.php
│   │   ├── order-detail.php
│   │   ├── order-form.php
│   │   ├── order-status.php
│   │   ├── payment.php
│   │   ├── receipt.php
│   │   ├── signup.php
│   │   └── time-remaining.php
│   │
│   └── index.php                  # Application homepage
│
├── .dockerignore
├── .env.example                   # Environment configuration template
├── .gitignore
├── azure-startup.sh               # Azure App Service startup script
├── Dockerfile                     # Docker container configuration
├── package-lock.json
├── package.json
├── README.md
└── start.sh                       # Container startup script
```

### Directory Overview

| Directory | Description |
| --- | --- |
| `app/config/` | Database connections and environment configuration. |
| `app/functions/` | Reusable business logic and database operations. |
| `app/includes/` | Authentication, application initialization, storage, password recovery, and utility functions. |
| `app/partials/` | Shared UI components and page layouts. |
| `database/migrations/` | PostgreSQL database schema definitions. |
| `database/seeders/` | Initial device data and demonstration data. |
| `docs/` | Project documentation and application screenshots. |
| `public/admin/` | Server-rendered administration pages. |
| `public/api/` | API endpoints for customer and administrative operations. |
| `public/assets/` | Stylesheets, JavaScript, images, and third-party libraries. |
| `public/pages/` | Server-rendered customer pages. |

The project follows a modular native PHP architecture with
Server-Side Rendering (SSR) and AJAX. Application logic,
database scripts, and configuration files are separated
from the public web root to improve maintainability and security.

<p align="right">(<a href="#readme-top">back to top</a>)</p>




<!-- GETTING STARTED -->

## Getting Started

Follow the instructions below to set up and run NovaPS
in a local development environment.

### Prerequisites

Make sure the following software and services are available:

| Requirement | Recommended Version / Description |
| --- | --- |
| PHP | 8.3 or later |
| PostgreSQL | 15 or later, with SSL enabled |
| Git | Latest stable version |
| Supabase | Project with private storage buckets |
| Web Browser | Chrome, Firefox, or Microsoft Edge |
| Docker | Optional, for containerized deployment |
| Node.js and npm | Optional, for dependency management |

#### Required PHP Extensions

- `pdo`
- `pdo_pgsql`
- `mbstring`
- `curl`
- `fileinfo`
- `session`
- `openssl`

Verify your PHP installation:

```bash
php -v
php -m
```

### Installation

#### 1. Clone the Repository

```bash
git clone https://github.com/derzpagusti/Playstation-Rental-Project.git
cd Playstation-Rental-Project
```

#### 2. Configure Environment Variables

Copy the provided environment configuration template.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For Linux or macOS:

```bash
cp .env.example .env
```

Open the `.env` file and configure the application,
PostgreSQL database, and Supabase Storage credentials.

```dotenv
APP_ENV=local
APP_DEBUG=true
APP_TIMEZONE=Asia/Jakarta

# PostgreSQL Database
DB_HOST=YOUR_DATABASE_HOST
DB_PORT=5432
DB_NAME=YOUR_DATABASE_NAME
DB_USER=YOUR_DATABASE_USER
DB_PASSWORD=YOUR_DATABASE_PASSWORD

# Supabase Storage
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY

SUPABASE_IDENTITY_BUCKET=identity
SUPABASE_PAYMENT_BUCKET=payment

# Session Configuration
SESSION_LIFETIME=28800
CORS_ALLOWED_ORIGINS=

# Booking Configuration
BOOKING_MAX_ACTIVE=2
PAYMENT_WINDOW_MINUTES=5

# Account Recovery
RECOVERY_PIN_PEPPER=YOUR_GENERATED_SECRET
```

The current database configuration requires an SSL-enabled
PostgreSQL connection.

Never commit the `.env` file or expose sensitive credentials
in client-side code.

#### 3. Generate a Recovery PIN Secret

Generate a cryptographically secure secret using PHP:

```bash
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

Copy the generated value into the following environment
variable:

```dotenv
RECOVERY_PIN_PEPPER=YOUR_GENERATED_SECRET
```

Keep this secret private and persistent. Changing it may
invalidate existing recovery PINs.

#### 4. Configure Supabase Storage

Create a project in the [Supabase Dashboard](https://supabase.com/dashboard).

Navigate to the Storage section and create the following
private buckets:

| Bucket | Purpose |
| --- | --- |
| `identity` | Customer identity documents |
| `payment` | Booking and rental extension payment proofs |

Both buckets must remain private.

The application accesses stored documents through
authenticated PHP endpoints using server-side credentials.

Make sure the bucket names match the values configured
in the `.env` file.

#### 5. Run Database Migrations

Create or select an empty PostgreSQL development database
and configure its connection details in `.env`.

Execute the database migration command:

```bash
php database/migrate.php migrations
```

The migration runner creates the application database
tables, constraints, indexes, and database view.

The main database objects include:

- `users`
- `device`
- `booking`
- `payment`
- `rental`
- `rental_extension`
- `v_rental`

The `schema_migrations` table records previously executed
migration and seeder files.

#### 6. Seed Initial Device Data

Populate the database with initial PlayStation inventory:

```bash
php database/migrate.php seeders
```

The default device seeder includes:

| Device Category | Quantity | Daily Rental Price |
| --- | ---: | ---: |
| PlayStation 3 | 2 | Rp50,000 |
| PlayStation 4 | 2 | Rp100,000 |

The migration runner skips previously executed migration
and seeder files.

#### 7. Create an Administrator Account

Generate a password hash for your administrator account:

```bash
php -r "echo password_hash('YOUR_STRONG_PASSWORD', PASSWORD_DEFAULT), PHP_EOL;"
```

Execute the following SQL statement using PostgreSQL
or the Supabase SQL Editor.

Replace the example username and password hash before
executing the statement.

```sql
INSERT INTO users (
    role,
    full_name,
    username,
    password_hash
)
VALUES (
    'admin',
    'Administrator',
    'admin',
    'YOUR_GENERATED_PASSWORD_HASH'
);
```

Customer accounts can be created through the registration
page.

#### 8. Start the Development Server

Run the application from the project root directory:

```bash
php -S localhost:8000 -t public
```

Open the application in your web browser.

| Portal | URL |
| --- | --- |
| Customer Homepage | http://localhost:8000/ |
| Customer Login | http://localhost:8000/pages/login.php |
| Customer Registration | http://localhost:8000/pages/signup.php |
| Admin Login | http://localhost:8000/admin/login.php |

The `public/` directory must be used as the document root
to prevent direct HTTP access to application configuration
and private files.

### Running with Docker (Optional)

Build the Docker image:

```bash
docker build -t novaps .
```

Start the container using the configured environment file:

```bash
docker run -d --name novaps --env-file .env -p 8000:10000 -v novaps-private:/var/www/app/novaps-private novaps
```

Access the application at:

```text
http://localhost:8000
```

Make sure the PostgreSQL database and Supabase Storage
are reachable from the container and that database
migrations have already been executed.

The mounted volume preserves private runtime data,
including password recovery rate-limit records.

### Troubleshooting

| Issue | Possible Solution |
| --- | --- |
| Database connection failed | Verify database credentials, network connectivity, and SSL configuration. |
| PDO driver not found | Enable the `pdo_pgsql` PHP extension. |
| Image upload failed | Verify Supabase credentials, private bucket configuration, and file size. |
| Recovery PIN configuration error | Make sure `RECOVERY_PIN_PEPPER` contains a valid secret. |
| Recovery rate-limit storage error | Ensure the PHP process can write to the private runtime directory. |
| CSS or JavaScript not loading | Make sure `public/` is configured as the document root. |
| No devices available | Execute the initial device seeder. |
| Session or login issues | Check the environment configuration and clear browser cookies. |

<p align="right">(<a href="#readme-top">back to top</a>)</p>





<!-- USAGE -->

## Usage

NovaPS provides separate interfaces for customers and
administrators to manage PlayStation rental operations.

### Customer Portal

Customers can access the application through the homepage.

#### 1. Account Registration

- Open the NovaPS homepage.
- Select the registration option.
- Enter personal information.
- Create a password and recovery PIN.
- Register and log in to the customer account.
- Complete the identity document requirements before booking.

#### 2. PlayStation Reservation

- Browse available PlayStation units.
- Select a PlayStation category.
- Choose the desired rental quantity and duration.
- Complete the delivery information.
- Review the rental cost.
- Select a payment method.
- Confirm the reservation.

#### 3. Payment

NovaPS supports two payment methods:

| Payment Method | Process |
| --- | --- |
| QRIS | Complete the payment, upload payment proof, and wait for administrator verification. |
| Cash | Complete the payment through the cash payment process and wait for administrator confirmation. |

#### 4. Order Tracking

- Open the order history page.
- Select an existing booking.
- View payment and delivery information.
- Monitor the order progress timeline.
- Access the transaction receipt.

#### 5. Rental Monitoring

After the rented unit has been delivered:

- Open the Time Remaining page.
- Monitor the live rental countdown.
- View the remaining rental duration and progress bar.
- Check the rental status.
- Request a rental extension when necessary.

#### 6. Rental Extension

- Select an active rental.
- Choose the additional rental duration.
- Review the additional rental cost.
- Complete the extension payment.
- Upload the payment proof.
- Wait for administrator approval.

Once approved, the rental deadline and total rental cost
are automatically recalculated.

#### 7. Profile and Account Security

Customers can manage their accounts through the My Profile page:

- Update personal information.
- Upload or replace identity documents.
- Check identity verification status.
- Change account passwords.
- Manage recovery PINs.

### Admin Portal

Administrators can access the management interface through:

`/admin/login.php`

#### 1. Dashboard

- View operational summaries.
- Monitor rental activity.
- Review revenue information.
- Identify pending transactions and overdue rentals.

#### 2. Order Management

- Browse customer bookings.
- Review booking details.
- Review identity documents and payment proofs.
- Verify or reject payments.
- Update delivery status.
- Confirm that rented devices have been delivered.
- Process device returns.

#### 3. Unit Management

- View PlayStation inventory.
- Add new PlayStation units.
- Update device information and rental prices.
- Manage device availability and maintenance status.

Device serial numbers are generated automatically
when new units are added through the application.

#### 4. Rental Management

- Monitor active rentals.
- Track remaining rental durations.
- Identify overdue rentals.
- Review rental extension requests.
- Approve or reject extension payments.
- Manage outstanding late fees.
- Record device returns.

#### 5. User Management

- View registered customer accounts.
- Review customer information.
- Monitor customer identity verification information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>




## Contact

Follow us on social media:

* <a href="https://www.instagram.com/lunatic_nero?fqnt=N3R6bnY1MHczaHNv"><img src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white" align="center" /></a> Daffa Wendry A.F.N

* <a href="https://www.instagram.com/derz.pagusti_?fqnt=MTByOGN6cjEzNmRvdw=="><img src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white" align="center" /></a> Deras Pangestu Gusti

* <a href="https://www.instagram.com/jameskuol202?cnvx=MWZuaG03a3p3dzFhOQ=="><img src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white" align="center" /></a> James Kuol

<p align="right">(<a href="#readme-top">back to top</a>)</p>




## Acknowledgments

- [Best README Template by othneildrew](https://github.com/othneildrew/Best-README-Template)
- [Shields.io](https://shields.io/)
- [SweetAlert2](https://sweetalert2.github.io/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase](https://supabase.com/)

<p align="right">(<a href="#readme-top">back to top</a>)</p>




<!-- MARKDOWN LINKS & IMAGES -->
[contributors-shield]: https://img.shields.io/github/contributors/derzpagusti/Playstation-Rental-Project?style=for-the-badge
[contributors-url]: https://github.com/derzpagusti/Playstation-Rental-Project/graphs/contributors

[forks-shield]: https://img.shields.io/github/forks/derzpagusti/Playstation-Rental-Project?style=for-the-badge
[forks-url]: https://github.com/derzpagusti/Playstation-Rental-Project/network/members

[stars-shield]: https://img.shields.io/github/stars/derzpagusti/Playstation-Rental-Project?style=for-the-badge
[stars-url]: https://github.com/derzpagusti/Playstation-Rental-Project/stargazers

[issues-shield]: https://img.shields.io/github/issues/derzpagusti/Playstation-Rental-Project?style=for-the-badge
[issues-url]: https://github.com/derzpagusti/Playstation-Rental-Project/issues

[PHP-shield]: https://img.shields.io/badge/PHP-777BB4?style=for-the-badge&logo=php&logoColor=white
[PHP-url]: https://www.php.net/

[HTML-shield]: https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white
[HTML-url]: https://developer.mozilla.org/en-US/docs/Web/HTML

[CSS-shield]: https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css&logoColor=white
[CSS-url]: https://developer.mozilla.org/en-US/docs/Web/CSS

[Tailwind-shield]: https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white
[Tailwind-url]: https://tailwindcss.com/

[JavaScript-shield]: https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black
[JavaScript-url]: https://developer.mozilla.org/en-US/docs/Web/JavaScript

[PostgreSQL-shield]: https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white
[PostgreSQL-url]: https://www.postgresql.org/

[Supabase-shield]: https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white
[Supabase-url]: https://supabase.com/

[SweetAlert-shield]: https://img.shields.io/badge/SweetAlert2-A855F7?style=for-the-badge
[SweetAlert-url]: https://sweetalert2.github.io/

[Docker-shield]: https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white
[Docker-url]: https://www.docker.com/

[Azure-shield]: https://img.shields.io/badge/Microsoft_Azure-0078D4?style=for-the-badge
[Azure-url]: https://azure.microsoft.com/




