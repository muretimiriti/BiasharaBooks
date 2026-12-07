variable "resource_group_name" {
  type    = string
  default = "rg-biasharabooks-assessment"
}

variable "location" {
  type    = string
  default = "southafricanorth"
}

variable "vm_size" {
  type        = string
  default     = "Standard_B2s_v2"
  description = "Standard_B2s has a capacity restriction in southafricanorth; _v2 is the same burstable 2 vCPU/4GB family."
}

variable "admin_username" {
  type    = string
  default = "biasharaadmin"
}

variable "admin_ssh_public_key" {
  type        = string
  description = "Public half of the interactive admin keypair (private key never leaves the operator's machine)."
}

# The CI/CD deploy key is not a variable here: it's already baked into
# infra/cloud-init.yaml (one source of truth for both the original Task 3
# bootstrap and this custom_data), not duplicated into tfvars.
