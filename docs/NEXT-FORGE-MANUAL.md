# API

## How the "API" application works in next-forge

The API application runs on port 3002. We recommend deploying it to `api.{yourdomain}.com`.

`next-forge` exports the API from the `apps/api` directory. It is designed to be run separately from the main app, and is used to run isolated functions that are not part of the main user-facing application (e.g. webhooks, cron jobs, etc.).

### Overview

The API is designed to run serverless functions and is not intended to be used as a traditional Node.js server. However, it is designed to be as flexible as possible, and you can switch to running a traditional server if needed.

Functionally, splitting the API from the main app doesn't matter if you're running these projects on Vercel. Serverless functions are all independent pieces of infrastructure and can scale independently. However, having it run independently provides a dedicated endpoint for non-web applications (e.g. mobile apps, smart home devices, etc.).

### Features

- **Cron jobs**: Defined in the `apps/api/app/cron` directory. Each cron job is a `.ts` file that exports a route handler.
- **Webhooks**: Defined in the `apps/api/app/webhooks` directory. Each webhook is a `.ts` file that exports a route handler.

# App

## How the main application works in next-forge

![App Overview](/images/app.png)

The app application runs on port 3000. We recommend deploying it to `app.{yourdomain}.com`.

`next-forge` exports the main app from the `apps/app` directory. It is designed to be run on a subdomain of your choice and is used to run the main user-facing application.

### Overview

The app application is the main user-facing application built on Next.js. It is designed to be a starting point for your own unique projects, containing all the core functionality you need.

### Features

- **Design System**: Includes a variety of components, hooks, and utilities to help you get started.
- **Authentication**: Fully-featured authentication system with support for email login. Can be extended to support other providers and methods. Includes authenticated and unauthenticated route groups.
- **Database**: Connected to the Database and can fetch data in React Server Components.
- **Collaboration**: Includes Avatar Stack and Live Cursor components.
"""

# Web

## How the website application works in next-forge

The web application runs on port 3001. We recommend deploying it to `www.{yourdomain}.com`.

`next-forge` comes with a default website application, which is located in the `apps/web` folder.

### Overview

It's built on Next.js and Tailwind CSS, with some example pages scaffolded using TWBlocks. It's designed for you to customize and extend to your needs, whether that means keeping the default pages or replacing them with your own.

### Features

- **Design System**: Includes a variety of components, hooks, and utilities to help you get started.
- **CMS**: Connected to the CMS package to power your type-safe blog.
- **SEO**: Connected to the SEO package to optimize the site for search engines.
- **Analytics**: Connected to the Analytics package to track visitor behavior.
- **Observability**: Connected to the Observability package to track errors and performance.

# Studio

## Visualize and edit your database in a UI

The studio application runs on port 3005.

`next-forge` includes Prisma Studio, which is a visual editor for your database. To start it, run the following command:

```bash
pnpm dev --filter studio
```

# Storybook

## Frontend workshop for the design system

The storybook application runs on port 6006.

`next-forge` uses Storybook as a frontend workshop for the design system. It allows you to interact with the components in the design system, and see how they behave in different states.

### Configuration

By default, Storybook is configured with every component from `shadcn/ui`, and allows you to interact with them. It is also configured with the relevant fonts and higher-order components to ensure a consistent experience between your application and Storybook.

### Running the workshop

Storybook will start automatically when you run:

```bash
pnpm dev
```

You can also start it independently with:

```bash
pnpm dev --filter storybook
```

The preview will be available at `localhost:6006`.

### Adding stories

You can add your own components to the workshop by adding them to the `apps/storybook/stories` directory. Each component should have its own `.stories.tsx` file.
"""