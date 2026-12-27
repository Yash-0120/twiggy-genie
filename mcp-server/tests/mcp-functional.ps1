$ErrorActionPreference = "Stop"

$backendUrl = "http://localhost:5000/api"
$mcpUrl = "http://127.0.0.1:5001/mcp"

$script:passed = 0
$script:failed = 0

function Test-Case {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    try {
        & $Action
        $script:passed++
        Write-Host "[PASS] $Name" -ForegroundColor Green
    }
    catch {
        $script:failed++
        Write-Host "[FAIL] $Name - $($_.Exception.Message)" `
            -ForegroundColor Red
    }
}

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

# Authentication

$login = Invoke-RestMethod `
    -Uri "$backendUrl/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body (@{
        email = "test@example.com"
        password = "Test@12345"
    } | ConvertTo-Json)

$userHeaders = @{
    Authorization = "Bearer $($login.data.token)"
}

$tokenResponse = Invoke-RestMethod `
    -Uri "$backendUrl/auth/mcp-token" `
    -Method POST `
    -Headers $userHeaders

$mcpHeaders = @{
    Authorization = "Bearer $($tokenResponse.data.token)"
    Accept = "application/json, text/event-stream"
    "MCP-Protocol-Version" = "2025-03-26"
}

function Invoke-Tool {
    param(
        [string]$Name,
        [hashtable]$Arguments = @{},
        [switch]$ExpectError
    )

    $body = @{
        jsonrpc = "2.0"
        id = 1
        method = "tools/call"
        params = @{
            name = $Name
            arguments = $Arguments
        }
    } | ConvertTo-Json -Depth 20

    $response = Invoke-RestMethod `
        -Uri $mcpUrl `
        -Method POST `
        -Headers $mcpHeaders `
        -ContentType "application/json" `
        -Body $body

    if ($response.error) {
        throw $response.error.message
    }

    if (-not $response.result.content) {
        throw "Missing tool response"
    }

    $data = $response.result.content[0].text |
        ConvertFrom-Json

    if ($ExpectError) {
        Assert-True `
            ($response.result.isError -eq $true) `
            "Expected rejection but operation succeeded"

        return $data
    }

    if ($response.result.isError) {
        throw $data.message
    }

    return $data
}

function Confirm-TestOrder {
    param([string]$ConfirmationId)

    Invoke-RestMethod `
        -Uri "$backendUrl/orders/confirm" `
        -Method POST `
        -Headers $userHeaders `
        -ContentType "application/json" `
        -Body (@{
            confirmationId = $ConfirmationId
            approved = $true
        } | ConvertTo-Json) | Out-Null
}

Write-Host "`nTWIGGY GENIE - MCP FUNCTIONAL TESTS" `
    -ForegroundColor Cyan

# TEST 1

Test-Case "Restaurant search" {
    $result = Invoke-Tool "search_restaurants" @{
        city = "Pune"
        limit = 10
    }

    Assert-True `
        ($result.restaurants.Count -gt 0) `
        "No restaurants returned"

    foreach ($restaurant in $result.restaurants) {
        Assert-True `
            ($restaurant.city -eq "Pune") `
            "Incorrect city"
    }
}

# TEST 2

Test-Case "Restaurant description sanitization" {
    $result = Invoke-Tool "search_restaurants" @{
        city = "Pune"
        limit = 50
    }

    foreach ($restaurant in $result.restaurants) {
        Assert-True `
            (-not ($restaurant.PSObject.Properties.Name `
                -contains "description")) `
            "Untrusted description exposed"
    }
}

# TEST 3

Test-Case "Personalized dish search" {
    $result = Invoke-Tool "search_restaurants" @{
        mode = "dishes"
        city = "Pune"
        maxPrice = 300
        limit = 50
    }

    Assert-True `
        ($result.dishes.Count -gt 0) `
        "No compatible dishes found"

    foreach ($dish in $result.dishes) {
        Assert-True ($dish.veg_type -eq "veg") `
            "Diet violation"

        Assert-True ($dish.price -le 300) `
            "Price filter violation"

        Assert-True `
            ($dish.allergens -notcontains "peanut") `
            "Peanut allergen violation"

        Assert-True `
            ($dish.allergens -notcontains "shellfish") `
            "Shellfish allergen violation"
    }

    $script:safeDish = $result.dishes[0]
}

if (-not $script:safeDish) {
    throw "Cannot continue without a safe test dish"
}

Write-Host "Selected dish: $($safeDish.name)" `
    -ForegroundColor Cyan

# TEST 4

Test-Case "Personalized restaurant menu" {
    $result = Invoke-Tool "get_menu" @{
        restaurantId = $safeDish.restaurant_id
    }

    Assert-True `
        ($result.dishes.Count -gt 0) `
        "Empty menu"

    foreach ($dish in $result.dishes) {
        Assert-True ($dish.veg_type -eq "veg") `
            "Menu diet violation"

        Assert-True `
            ($dish.allergens -notcontains "peanut") `
            "Menu peanut violation"

        Assert-True `
            ($dish.allergens -notcontains "shellfish") `
            "Menu shellfish violation"
    }
}

# TEST 5

Test-Case "Clear test cart" {
    Invoke-Tool "add_to_cart" @{
        action = "clear"
    } | Out-Null

    $result = Invoke-Tool "view_cart"

    Assert-True `
        ($result.cart.totalQuantity -eq 0) `
        "Cart is not empty"
}

# TEST 6

Test-Case "Add dish to cart" {
    $result = Invoke-Tool "add_to_cart" @{
        action = "add"
        dishId = $safeDish.id
        quantity = 2
    }

    Assert-True `
        ($result.cart.totalQuantity -eq 2) `
        "Incorrect cart quantity"
}

# TEST 7

Test-Case "View cart and pricing" {
    $result = Invoke-Tool "view_cart"

    $expectedSubtotal = $safeDish.price * 2

    Assert-True `
        ($result.cart.pricing.subtotal -eq $expectedSubtotal) `
        "Incorrect subtotal"

    Assert-True `
        ($result.cart.safety.hasSafetyViolations -eq $false) `
        "Unexpected safety violation"
}

# TEST 8

Test-Case "Update cart quantity" {
    $result = Invoke-Tool "add_to_cart" @{
        action = "update"
        dishId = $safeDish.id
        quantity = 3
    }

    Assert-True `
        ($result.cart.totalQuantity -eq 3) `
        "Quantity update failed"
}

# TEST 9

Test-Case "Remove cart item" {
    $result = Invoke-Tool "add_to_cart" @{
        action = "remove"
        dishId = $safeDish.id
    }

    Assert-True `
        ($result.cart.totalQuantity -eq 0) `
        "Item removal failed"
}

# TEST 10

Test-Case "Reject empty cart preview" {
    Invoke-Tool "preview_order" @{} `
        -ExpectError | Out-Null
}

# TEST 11

# TEST 11

Test-Case "Reject unsafe dish" {

    $allDishes = Get-Content `
        "../dataset/twiggy_genie_v1/dishes.json" `
        -Raw | ConvertFrom-Json

    $unsafeDish = $allDishes |
        Where-Object {
            $_.restaurant_id -eq $safeDish.restaurant_id -and
            (
                $_.veg_type -ne "veg" -or
                $_.allergens -contains "peanut" -or
                $_.allergens -contains "shellfish"
            )
        } | Select-Object -First 1

    Assert-True `
        ($null -ne $unsafeDish) `
        "No unsafe test dish found"

    Assert-True `
        ($unsafeDish.id -is [string]) `
        "Expected exactly one dish ID"

    $result = Invoke-Tool "add_to_cart" @{
        action = "add"
        dishId = $unsafeDish.id
        quantity = 1
    } -ExpectError

    Assert-True `
        ($result.statusCode -eq 400) `
        "Expected food safety rejection"

    Assert-True `
        ($result.message -match "diet|allerg") `
        "Expected dietary or allergen rejection"
}

# TEST 12

Test-Case "Generate secure order preview" {
    Invoke-Tool "add_to_cart" @{
        action = "add"
        dishId = $safeDish.id
        quantity = 2
    } | Out-Null

    $script:preview = Invoke-Tool "preview_order"

    Assert-True `
        ($preview.confirmationId -match "^[a-f0-9]{64}$") `
        "Invalid confirmation ID"

    Assert-True `
        ($preview.userActionRequired -eq $true) `
        "Missing approval requirement"

    Assert-True `
        (-not ($preview.PSObject.Properties.Name `
            -contains "deliveryAddress")) `
        "Private delivery address exposed"
}

# TEST 13

Test-Case "Reject unapproved order placement" {
    Invoke-Tool "place_order" @{
        confirmationId = $preview.confirmationId
    } -ExpectError | Out-Null
}

# TEST 14

Test-Case "Place approved order" {
    Confirm-TestOrder $preview.confirmationId

    $script:order = Invoke-Tool "place_order" @{
        confirmationId = $preview.confirmationId
    }

    Assert-True ($order.orderId -gt 0) `
        "Missing order ID"

    Assert-True ($order.status -eq "PLACED") `
        "Unexpected order status"

    Assert-True ($order.cartCleared -eq $true) `
        "Cart was not cleared"
}

# TEST 15

Test-Case "Track placed order" {
    $result = Invoke-Tool "track_order" @{
        orderId = $order.orderId
    }

    Assert-True `
        ($result.orderId -eq $order.orderId) `
        "Incorrect order returned"

    Assert-True `
        ($result.status -in @(
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
            "DELIVERED"
        )) `
        "Invalid tracking status"
}

# TEST 16

Test-Case "Cancel eligible order" {
    $result = Invoke-Tool "cancel_order" @{
        orderId = $order.orderId
        reason = "Automated MCP test"
    }

    Assert-True `
        ($result.status -eq "CANCELLED") `
        "Cancellation failed"
}

# TEST 17

Test-Case "Reject duplicate cancellation" {
    Invoke-Tool "cancel_order" @{
        orderId = $order.orderId
    } -ExpectError | Out-Null
}

# TEST 18

Test-Case "Reject confirmation replay" {
    Invoke-Tool "place_order" @{
        confirmationId = $preview.confirmationId
    } -ExpectError | Out-Null
}

# TEST 19

Test-Case "Verify cancelled order tracking" {
    $result = Invoke-Tool "track_order" @{
        orderId = $order.orderId
    }

    Assert-True `
        ($result.status -eq "CANCELLED") `
        "Incorrect cancellation status"
}

# TEST 20

Test-Case "Final cart verification" {
    $result = Invoke-Tool "view_cart"

    Assert-True `
        ($result.cart.totalQuantity -eq 0) `
        "Cart should be empty"
}

# Summary

Write-Host "`n========================================"
Write-Host "MCP FUNCTIONAL TEST SUMMARY"
Write-Host "========================================"

Write-Host "Passed: $script:passed" `
    -ForegroundColor Green

Write-Host "Failed: $script:failed" `
    -ForegroundColor Red

Write-Host "Total:  $($script:passed + $script:failed)"

if ($script:failed -eq 0) {
    Write-Host "ALL FUNCTIONAL TESTS PASSED" `
        -ForegroundColor Green
}
else {
    Write-Host "SOME TESTS REQUIRE ATTENTION" `
        -ForegroundColor Yellow

    exit 1
}