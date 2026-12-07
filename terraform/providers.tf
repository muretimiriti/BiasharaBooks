terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }

  # Bootstrapped once via Task 4's storage account (its own container, separate
  # from the app-artifacts container). Azure AD auth, not an account key --
  # same RBAC-only posture as the rest of this project.
  backend "azurerm" {
    resource_group_name  = "rg-biasharabooks-assessment"
    storage_account_name = "biasharabooksst597b3d"
    container_name       = "tfstate"
    key                  = "biasharabooks.tfstate"
    use_azuread_auth     = true
  }
}

provider "azurerm" {
  features {}
}
