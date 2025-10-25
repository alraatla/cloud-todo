# Cloud Todo Frontend

This project is a React + TypeScript single page application built with [Vite](https://vitejs.dev/) and styled using [MUI](https://mui.com/). It is designed to be deployed to Azure App Service alongside an Azure Functions backend.

## Getting Started

```bash
npm install
npm run dev
```

### Environment Variables

Create a `.env` file based on `.env.example` and set the base URL for the Azure Functions API:

```
VITE_FUNCTIONS_BASE_URL=https://<your-functions-app>.azurewebsites.net/api
```

## Building for Production

```bash
npm run build
```

The compiled assets will be output to the `dist` directory.

## Deploying to Azure App Service

1. Configure the App Service to use the Node.js 18 LTS stack (or later) in *Linux* mode.
2. Set the following application settings:
   - `SCM_DO_BUILD_DURING_DEPLOYMENT` = `true`
   - `VITE_FUNCTIONS_BASE_URL` = `https://<your-functions-app>.azurewebsites.net/api`
3. Deploy the repository contents (or the `dist` folder) to the App Service.
4. Ensure the startup command runs the Vite preview server for production builds:

   ```bash
   npm install --production=false && npm run build && npx serve -s dist -l 8080
   ```

   When using App Service build automation, you can configure the startup command directly in the App Service configuration.

The `public/web.config` file provides URL rewriting so that client-side routing works correctly when hosted on Azure App Service (Windows-based plans).
