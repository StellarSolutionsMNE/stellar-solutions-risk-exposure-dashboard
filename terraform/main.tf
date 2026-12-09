terraform {
  required_version = ">= 1.4, < 2.0"
}

# terraform_data uses Terraform's built-in provider.
resource "terraform_data" "dashboard" {
  input = {
    name          = "risk-exposure-dashboard"
    default_score = 70
  }
}

output "dashboard" {
  value = terraform_data.dashboard.output
}
