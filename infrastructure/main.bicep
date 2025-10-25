@description('Location for all resources.')
param location string = resourceGroup().location

@description('Name of the Storage Account that will host Table Storage.')
param storageAccountName string

@description('SKU for the Storage Account.')
@allowed([
  'Standard_LRS'
  'Standard_GRS'
  'Standard_RAGRS'
  'Standard_ZRS'
  'Premium_LRS'
])
param storageSkuName string = 'Standard_LRS'

@description('Name of the table to store todo items.')
param storageTableName string = 'todos'

@description('Name of the Application Insights resource.')
param appInsightsName string

@description('Name of the hosting plan for the Function App.')
param functionPlanName string

@description('SKU name for the Function App hosting plan.')
param functionPlanSkuName string = 'Y1'

@description('SKU tier for the Function App hosting plan.')
param functionPlanSkuTier string = 'Dynamic'

@description('Name of the Function App.')
param functionAppName string

@description('Worker runtime for the Function App.')
@allowed([
  'python'
])
param functionWorkerRuntime string = 'python'

@description('Linux runtime stack for the Function App (format: python|<version>).')
param functionLinuxFxVersion string = 'python|3.11'

@description('Functions extension version for the Function App.')
param functionsExtensionVersion string = '~4'

@description('Name of the App Service plan for the web application.')
param webPlanName string

@description('SKU name for the web application App Service plan.')
param webPlanSkuName string = 'F1'

@description('SKU tier for the web application App Service plan.')
param webPlanSkuTier string = 'Free'

@description('Name of the React web application.')
param webAppName string

@description('Linux runtime stack for the web application (format: NODE|<version>).')
param webAppLinuxFxVersion string = 'NODE|20-lts'

@description('Name of the application setting used to expose the Storage Account connection string.')
param storageConnectionStringSettingName string = 'StorageAccountConnectionString'

var storageAccountKey = listKeys(resourceId('Microsoft.Storage/storageAccounts', storageAccountName), '2023-01-01').keys[0].value
var storageAccountConnectionString = 'DefaultEndpointsProtocol=https;EndpointSuffix=${environment().suffixes.storage};AccountName=${storageAccountName};AccountKey=${storageAccountKey}'

resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: storageAccountName
  location: location
  sku: {
    name: storageSkuName
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: true
    supportsHttpsTrafficOnly: true
  }
}

resource tableService 'Microsoft.Storage/storageAccounts/tableServices@2023-01-01' = {
  name: '${storageAccount.name}/default'
}

resource todoTable 'Microsoft.Storage/storageAccounts/tableServices/tables@2023-01-01' = {
  name: '${storageAccount.name}/default/${storageTableName}'
  properties: {}
  dependsOn: [
    tableService
  ]
}

resource appInsights 'microsoft.insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    IngestionMode: 'ApplicationInsights'
  }
}

resource functionPlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: functionPlanName
  location: location
  kind: 'functionapp'
  sku: {
    name: functionPlanSkuName
    tier: functionPlanSkuTier
  }
  properties: {
    reserved: true
  }
}

resource functionApp 'Microsoft.Web/sites@2023-12-01' = {
  name: functionAppName
  location: location
  kind: 'functionapp,linux'
  properties: {
    serverFarmId: functionPlan.id
    siteConfig: {
      linuxFxVersion: functionLinuxFxVersion
      appSettings: [
        {
          name: 'AzureWebJobsStorage'
          value: storageAccountConnectionString
        }
        {
          name: storageConnectionStringSettingName
          value: storageAccountConnectionString
        }
        {
          name: 'AZURE_TABLES_CONNECTION_STRING'
          value: storageAccountConnectionString
        }
        {
          name: 'TASKS_TABLE_NAME'
          value: storageTableName
        }
        {
          name: 'FUNCTIONS_EXTENSION_VERSION'
          value: functionsExtensionVersion
        }
        {
          name: 'FUNCTIONS_WORKER_RUNTIME'
          value: functionWorkerRuntime
        }
        {
          name: 'APPINSIGHTS_INSTRUMENTATIONKEY'
          value: appInsights.properties.InstrumentationKey
        }
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: appInsights.properties.ConnectionString
        }
      ]
      http20Enabled: true
      ftpsState: 'Disabled'
    }
  }
  dependsOn: [
    todoTable
  ]
}

resource webPlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: webPlanName
  location: location
  kind: 'app,linux'
  sku: {
    name: webPlanSkuName
    tier: webPlanSkuTier
  }
  properties: {
    reserved: true
  }
}

resource webApp 'Microsoft.Web/sites@2023-12-01' = {
  name: webAppName
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: webPlan.id
    siteConfig: {
      linuxFxVersion: webAppLinuxFxVersion
      appSettings: [
        {
          name: storageConnectionStringSettingName
          value: storageAccountConnectionString
        }
        {
          name: 'APPINSIGHTS_INSTRUMENTATIONKEY'
          value: appInsights.properties.InstrumentationKey
        }
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: appInsights.properties.ConnectionString
        }
        {
          name: 'VITE_FUNCTIONS_BASE_URL'
          value: 'https://${functionApp.properties.defaultHostName}/api'
        }
      ]
      http20Enabled: true
      ftpsState: 'Disabled'
    }
  }
}

output functionAppUrl string = 'https://${functionApp.properties.defaultHostName}'
output storageAccountConnectionStringOutput string = storageAccountConnectionString
output webAppUrl string = 'https://${webApp.properties.defaultHostName}'
