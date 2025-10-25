# Cloud Todo

This repository contains the infrastructure templates for deploying the Cloud Todo application. The templates provision Azure resources required for the backend Function App, data storage, and a React-based web frontend.

## Infrastructure as Code

The [`infrastructure/main.bicep`](infrastructure/main.bicep) template deploys the following resources:

- Azure Storage account with Table Storage for persisting todo items.
- Azure Application Insights instance for telemetry.
- Azure Functions (Python) app hosted on a Linux consumption plan.
- Linux App Service plan and Web App to host the React frontend.

Resource names, locations, SKU selections, runtime stacks, and key configuration settings are parameterized so that the deployment can be customized per environment.

### Parameters

| Parameter | Description |
|-----------|-------------|
| `location` | Azure region for all resources (defaults to the resource group location). |
| `storageAccountName` | Name of the Storage Account hosting Table Storage. |
| `storageSkuName` | Storage SKU (e.g., `Standard_LRS`). |
| `storageTableName` | Name of the Table Storage table for todo items (defaults to `todos`). |
| `appInsightsName` | Application Insights resource name. |
| `functionPlanName` / `functionPlanSkuName` / `functionPlanSkuTier` | Hosting plan name and SKU for the Function App. |
| `functionAppName` | Function App resource name. |
| `functionWorkerRuntime` | Functions worker runtime (defaults to `python`). |
| `functionLinuxFxVersion` | Linux runtime stack for the Function App (defaults to `python|3.11`). |
| `functionsExtensionVersion` | Functions extension version (defaults to `~4`). |
| `webPlanName` / `webPlanSkuName` / `webPlanSkuTier` | App Service plan for the React web app. |
| `webAppName` | Web App resource name. |
| `webAppLinuxFxVersion` | Runtime stack for the Web App (defaults to `NODE|20-lts`). |
| `storageConnectionStringSettingName` | Name of the app setting that exposes the Storage Account connection string to the apps. |

### Outputs

The deployment emits values that can be consumed by deployment scripts or CI/CD pipelines:

- `functionAppUrl` – HTTPS endpoint for the Function App.
- `storageAccountConnectionStringOutput` – Storage connection string for app configuration.
- `webAppUrl` – HTTPS endpoint for the React web app.

## Resource provider registration (once per subscription)

Some regions/subscriptions require the following resource providers to be registered before creating Application Insights or related resources. Run these once per subscription:

```powershell
# Optional: confirm current subscription
az account show --query name

# Register required providers
az provider register --namespace Microsoft.OperationalInsights
az provider register --namespace Microsoft.Insights

# Verify they show as Registered (may take a minute)
az provider show -n Microsoft.OperationalInsights --query registrationState -o tsv
az provider show -n Microsoft.Insights --query registrationState -o tsv
```

## Deployment

> **Prerequisites:** Azure CLI (2.20.0 or later) signed in to a subscription and an existing resource group.

1. Clone this repository and change into the project directory.
2. Review or customize the parameter values in one of the environment parameter files under [`parameters/`](parameters/) (e.g. [`parameters/dev.parameters.json`](parameters/dev.parameters.json) or [`parameters/prod.parameters.json`](parameters/prod.parameters.json)).
   Adjust the resource names and settings to match your environment.
3. Run the deployment using the Azure CLI, referencing the appropriate parameter file:

   ```bash
   az deployment group create \
     --resource-group <resource-group-name> \
     --template-file infrastructure/main.bicep \
     --parameters @parameters/dev.parameters.json
   ```

   Replace the parameter file path with the environment you want to deploy (for example `@parameters/prod.parameters.json`).
Additional parameters such as location, SKU selections, and runtime stacks can be supplied with extra `--parameters` arguments if you need to override the file values.

### How parameter files interact with defaults

The Bicep template defines defaults for several parameters (for example `param storageTableName string = 'todos'`).
These default values are used when a deployment does not explicitly supply a value.
Supplying a value in a parameter file such as [`parameters/dev.parameters.json`](parameters/dev.parameters.json) overrides the default at deployment time, allowing each environment to customize names or settings while the template continues to provide sensible fallbacks.

4. Retrieve the deployment outputs (function URL, storage connection string, and web app URL) for downstream configuration:

   ```bash
   az deployment group show \
     --resource-group <resource-group-name> \
     --name <deployment-name> \
     --query "properties.outputs"
   ```

These values can be used to populate application settings or environment variables in your CI/CD pipeline.
