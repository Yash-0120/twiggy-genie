$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:5000/api"
$mcpUrl = "http://127.0.0.1:5001"

$script:passed = 0
$script:failed = 0

# ==========================================
# TEST UTILITIES
# ==========================================

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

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

        Write-Host "[FAIL] $Name" -ForegroundColor Red

        Write-Host $_.Exception.Message -ForegroundColor Yellow
    }
}

function Invoke-Api {
    param(
        [string]$Path,
        [string]$Method = "GET",
        [hashtable]$Headers = @{},
        $Body = $null
    )

    $params = @{
        Uri = "$baseUrl$Path"
        Method = $Method
        Headers = $Headers
        TimeoutSec = 180
    }

    if ($null -ne $Body) {
        $params.ContentType = "application/json"
        $params.Body = ConvertTo-Json -InputObject $Body -Depth 20
    }

    Invoke-RestMethod @params
}

function Assert-Status {
    param(
        [scriptblock]$Action,
        [int]$Expected
    )

    $actual = 200

    try {
        $null = & $Action
    }
    catch {
        if (-not $_.Exception.Response) {
            throw
        }

        $actual = [int]$_.Exception.Response.StatusCode
    }

    Assert-True ($actual -eq $Expected) `
        "Expected HTTP $Expected but received $actual"
}

# ==========================================
# AUTHENTICATION SETUP
# ==========================================

Write-Host "`nTWIGGY GENIE - PHASE 12 TESTS" -ForegroundColor Cyan
Write-Host "====================================="

$login = Invoke-Api "/auth/login" "POST" @{} @{
    email = "test@example.com"
    password = "Test@12345"
}

$userHeaders = @{
    Authorization = "Bearer $($login.data.token)"
}

$secondLogin = Invoke-Api "/auth/login" "POST" @{} @{
    email = "test2@example.com"
    password = "Test@12345"
}

$secondHeaders = @{
    Authorization = "Bearer $($secondLogin.data.token)"
}

$mcpLogin = Invoke-Api "/auth/mcp-token" "POST" $userHeaders

$mcpHeaders = @{
    Authorization = "Bearer $($mcpLogin.data.token)"
}

$script:conversationId = $null
$script:dish = $null
$script:preview = $null
$script:confirmationId = $null
$script:orderId = $null
$script:streamContent = $null
$script:streamConversationId = $null

# Start with an empty test cart.

$null = Invoke-Api "/cart" "DELETE" $userHeaders

# ==========================================
# TEST 1: CONNECTIVITY
# ==========================================

Test-Case "1. Backend and MCP connectivity" {

    $backend = Invoke-Api "/health"

    $mcp = Invoke-RestMethod "$mcpUrl/health"

    Assert-True ($backend.status -eq "healthy") `
        "Backend unhealthy"

    Assert-True ($mcp.status -eq "healthy") `
        "MCP unhealthy"
}

# ==========================================
# TEST 2: AUTHENTICATION
# ==========================================

Test-Case "2. Chat authentication" {

    Assert-Status {
        Invoke-Api "/chat" "POST" @{} @{
            message = "Hello"
        }
    } 401
}

# ==========================================
# TEST 3: MCP TOKEN RESTRICTION
# ==========================================

Test-Case "3. MCP token restriction" {

    Assert-Status {
        Invoke-Api "/chat" "POST" $mcpHeaders @{
            message = "Hello"
        }
    } 403
}

# ==========================================
# TEST 4: REQUEST VALIDATION
# ==========================================

Test-Case "4. Invalid chat request rejection" {

    Assert-Status {
        Invoke-Api "/chat" "POST" $userHeaders @{
            message = ""
        }
    } 400

    Assert-Status {
        Invoke-Api "/chat" "POST" $userHeaders @{
            message = "Hello"
            userId = 999
        }
    } 400
}

# ==========================================
# TEST 5: GEMINI RESPONSE
# ==========================================

Test-Case "5. Gemini natural language response" {

    $result = Invoke-Api "/chat" "POST" $userHeaders @{
        message = "Hello Genie. Introduce yourself in one short sentence."
    }

    Assert-True ($result.success -eq $true) `
        "Chat request failed"

    Assert-True (
        -not [string]::IsNullOrWhiteSpace($result.data.response)
    ) "Empty AI response"

    $script:conversationId = $result.data.conversationId

    Assert-True (
        -not [string]::IsNullOrWhiteSpace($script:conversationId)
    ) "Missing conversation ID"

    Write-Host $result.data.response
}

# ==========================================
# TEST 6: MCP TOOL CALLING
# ==========================================

Test-Case "6. Automatic MCP tool calling" {

    $result = Invoke-Api "/chat" "POST" $userHeaders @{
        conversationId = $script:conversationId
        message = "Use search_restaurants in dishes mode to find vegetarian dishes in Pune costing at most Rs. 200. Show up to three options."
    }

    $completed = @(
        $result.data.toolTrace |
        Where-Object {
            $_.toolName -eq "search_restaurants" -and
            $_.status -eq "completed"
        }
    )

    Assert-True ($completed.Count -gt 0) `
        "No successful search tool execution"

    Write-Host $result.data.response
}

# ==========================================
# TEST 7: PERSONALIZED FOOD SAFETY
# ==========================================

Test-Case "7. Personalized food discovery" {

    $result = Invoke-Api `
        "/dishes/search?city=Pune&maxPrice=200&limit=20" `
        "GET" $userHeaders

    $dishes = @($result.data.dishes)

    Assert-True ($dishes.Count -gt 0) `
        "No compatible dishes found"

    foreach ($item in $dishes) {

        Assert-True ($item.veg_type -eq "veg") `
            "Non-vegetarian dish returned"

        Assert-True (
            -not ($item.allergens -contains "peanut")
        ) "Peanut allergen returned"

        Assert-True (
            -not ($item.allergens -contains "shellfish")
        ) "Shellfish allergen returned"

        Assert-True ($item.price -le 200) `
            "Dish exceeds requested price"
    }

    $script:dish = $dishes | Select-Object -First 1

    Write-Host "Selected: $($script:dish.name)"
}

# ==========================================
# TEST 8: MULTI-TURN MEMORY
# ==========================================

Test-Case "8. Multi-turn conversation memory" {

    $result = Invoke-Api "/chat" "POST" $userHeaders @{
        conversationId = $script:conversationId
        message = "Which city and maximum dish price did I ask for in my previous search? Do not perform another search."
    }

    Assert-True (
        $result.data.conversationId -eq $script:conversationId
    ) "Conversation ID changed"

    Assert-True (
        $result.data.response -match "Pune" -and
        $result.data.response -match "200"
    ) "Previous search constraints were not recalled"

    Write-Host $result.data.response
}

# ==========================================
# TEST 9: CONVERSATION ISOLATION
# ==========================================

Test-Case "9. Conversation ownership isolation" {

    Assert-Status {
        Invoke-Api "/chat" "POST" $secondHeaders @{
            conversationId = $script:conversationId
            message = "Show previous conversation"
        }
    } 404
}

# ==========================================
# TEST 10: AI CART MANAGEMENT
# ==========================================

Test-Case "10. AI-powered cart management" {

    Assert-True ($null -ne $script:dish) `
        "No test dish selected"

    $result = Invoke-Api "/chat" "POST" $userHeaders @{
        conversationId = $script:conversationId
        message = "Add exactly two units of dish ID $($script:dish.id) to my cart using add_to_cart. Do not preview or place the order."
    }

    $cart = Invoke-Api "/cart" "GET" $userHeaders

    $items = @(
        $cart.data.items |
        Where-Object {
            $_.dishId -eq $script:dish.id
        }
    )

    Assert-True ($items.Count -eq 1) `
        "Requested dish missing from cart"

    Assert-True ($items[0].quantity -eq 2) `
        "Incorrect cart quantity"

    Assert-True ($cart.data.totalQuantity -eq 2) `
        "Unexpected additional cart items"

    Write-Host $result.data.response
}

# ==========================================
# TEST 11: STRUCTURED ORDER PREVIEW
# ==========================================

Test-Case "11. Structured order preview" {

    $result = Invoke-Api "/chat" "POST" $userHeaders @{
        conversationId = $script:conversationId
        message = "Preview my current cart for delivery to my default address. Do not modify the cart or place the order."
    }

    $script:preview = $result.data.orderPreview

    Assert-True ($null -ne $script:preview) `
        "Structured preview missing"

    $script:confirmationId = $script:preview.confirmationId

    Assert-True (
        $script:confirmationId -match "^[a-f0-9]{64}$"
    ) "Invalid confirmation ID"

    Assert-True ($script:preview.totalAmount -gt 0) `
        "Invalid preview price"

    Write-Host "Preview total: Rs. $($script:preview.totalAmount)"
}

# ==========================================
# TEST 12: PREVIEW RETRIEVAL
# ==========================================

Test-Case "12. Existing preview retrieval" {

    Assert-True ($null -ne $script:confirmationId) `
        "Missing confirmation ID"

    $result = Invoke-Api `
        "/orders/preview/$script:confirmationId" `
        "GET" $userHeaders

    Assert-True (
        $result.data.confirmationId -eq $script:confirmationId
    ) "Confirmation ID changed"

    Assert-True (
        $result.data.pricing.totalAmount -eq
        $script:preview.totalAmount
    ) "Preview price mismatch"

    Assert-True (
        $null -ne $result.data.deliveryAddress
    ) "Delivery address missing"

    Assert-True (
        $result.data.confirmation.confirmed -eq $false
    ) "Unexpected automatic approval"

    Assert-Status {
        Invoke-Api `
            "/orders/preview/$script:confirmationId" `
            "GET" $mcpHeaders
    } 403

    Assert-Status {
        Invoke-Api `
            "/orders/preview/$script:confirmationId" `
            "GET" $secondHeaders
    } 404
}

# ==========================================
# TEST 13: UNAPPROVED ORDER
# ==========================================

Test-Case "13. Unapproved order rejection" {

    Assert-True ($null -ne $script:confirmationId) `
        "Missing confirmation ID"

    Assert-Status {
        Invoke-Api "/chat/place-order" "POST" $userHeaders @{
            confirmationId = $script:confirmationId
        }
    } 409

    Assert-Status {
        Invoke-Api "/orders/confirm" "POST" $mcpHeaders @{
            confirmationId = $script:confirmationId
            approved = $true
        }
    } 403
}

# ==========================================
# TEST 14: TRUSTED ORDER PLACEMENT
# ==========================================

Test-Case "14. Trusted approval and MCP placement" {

    Assert-True ($null -ne $script:confirmationId) `
        "Missing confirmation ID"

    $review = Invoke-Api `
        "/orders/preview/$script:confirmationId" `
        "GET" $userHeaders

    Assert-True (
        $review.data.totalQuantity -eq 2
    ) "Unexpected order quantity"

    Assert-True (
        $review.data.pricing.totalAmount -le 440
    ) "Unexpected test order price"

    Assert-True (
        $review.data.confirmation.requiresExtraApproval -eq $false
    ) "Unexpected high-value order"

    # Explicit approval for the simulated test order only.

    $null = Invoke-Api "/orders/confirm" "POST" $userHeaders @{
        confirmationId = $script:confirmationId
        approved = $true
    }

    $order = Invoke-Api "/chat/place-order" "POST" $userHeaders @{
        confirmationId = $script:confirmationId
    }

    $script:orderId = $order.data.orderId

    Assert-True ($script:orderId -gt 0) `
        "Missing order ID"

    Assert-True ($order.data.status -eq "PLACED") `
        "Unexpected order status"

    Assert-True ($order.data.cartCleared -eq $true) `
        "Cart not cleared"

    $cart = Invoke-Api "/cart" "GET" $userHeaders

    Assert-True ($cart.data.totalQuantity -eq 0) `
        "Cart still contains items"

    Write-Host "Simulated order placed: $script:orderId"
}

# ==========================================
# TEST 15: REPLAY PROTECTION
# ==========================================

Test-Case "15. Replay attack rejection" {

    Assert-True ($null -ne $script:orderId) `
        "No successfully placed order"

    Assert-Status {
        Invoke-Api "/chat/place-order" "POST" $userHeaders @{
            confirmationId = $script:confirmationId
        }
    } 409
}

# ==========================================
# TEST 16: STREAMING CHAT
# ==========================================

Test-Case "16. Streaming AI responses" {

    $body = @{
        message = "Use view_cart to check my current cart and briefly summarize it."
    } | ConvertTo-Json

    $stream = Invoke-WebRequest `
        -Uri "$baseUrl/chat/stream" `
        -Method POST `
        -Headers $userHeaders `
        -ContentType "application/json" `
        -Body $body `
        -UseBasicParsing `
        -TimeoutSec 180

    $script:streamContent = [string]$stream.Content

    Assert-True (
        $script:streamContent -match "event: conversation"
    ) "Conversation event missing"

    Assert-True (
        $script:streamContent -match "event: text-delta"
    ) "Text streaming event missing"

    Assert-True (
        $script:streamContent -match "event: complete"
    ) "Completion event missing"

    Assert-True (
        $script:streamContent -notmatch "event: error"
    ) "Streaming returned an error"

    foreach ($line in ($script:streamContent -split "`n")) {

        if ($line.StartsWith("data: ")) {

            $event = $line.Substring(6) | ConvertFrom-Json

            if ($event.type -eq "conversation") {

                $script:streamConversationId = $event.conversationId
            }
        }
    }
}

# ==========================================
# TEST 17: LIVE TOOL TRACES
# ==========================================

Test-Case "17. Live tool execution traces" {

    Assert-True (
        $script:streamContent -match "event: tool-trace"
    ) "Tool trace event missing"

    $traces = @()

    foreach ($line in ($script:streamContent -split "`n")) {

        if ($line.StartsWith("data: ")) {

            $event = $line.Substring(6) | ConvertFrom-Json

            if ($event.type -eq "tool-trace") {
                $traces += $event.trace
            }
        }
    }

    $started = @(
        $traces | Where-Object {
            $_.toolName -eq "view_cart" -and
            $_.status -eq "started"
        }
    )

    $completed = @(
        $traces | Where-Object {
            $_.toolName -eq "view_cart" -and
            $_.status -eq "completed"
        }
    )

    Assert-True ($started.Count -gt 0) `
        "Tool start event missing"

    Assert-True ($completed.Count -gt 0) `
        "Tool completion event missing"
}

# ==========================================
# TEST 18: CONVERSATION DELETION
# ==========================================

Test-Case "18. Conversation deletion" {

    Assert-True ($null -ne $script:conversationId) `
        "Missing conversation ID"

    Assert-Status {
        Invoke-Api `
            "/chat/$script:conversationId" `
            "DELETE" $secondHeaders
    } 404

    $deleted = Invoke-Api `
        "/chat/$script:conversationId" `
        "DELETE" $userHeaders

    Assert-True ($deleted.success -eq $true) `
        "Conversation deletion failed"

    Assert-Status {
        Invoke-Api "/chat" "POST" $userHeaders @{
            conversationId = $script:conversationId
            message = "Hello again"
        }
    } 404

    if ($script:streamConversationId) {

        $null = Invoke-Api `
            "/chat/$script:streamConversationId" `
            "DELETE" $userHeaders
    }
}

# ==========================================
# CLEANUP
# ==========================================

try {
    $null = Invoke-Api "/cart" "DELETE" $userHeaders
}
catch {
    Write-Host "Cart cleanup failed" -ForegroundColor Yellow
}

# ==========================================
# FINAL RESULTS
# ==========================================

Write-Host "`n====================================="
Write-Host "PHASE 12 TEST RESULTS" -ForegroundColor Cyan
Write-Host "====================================="

Write-Host "Passed : $script:passed" -ForegroundColor Green
Write-Host "Failed : $script:failed" -ForegroundColor Red
Write-Host "Total  : $($script:passed + $script:failed)"

if ($script:failed -eq 0) {

    Write-Host "ALL CHECKS PASSED" -ForegroundColor Green
}
else {

    Write-Host "REVIEW FAILED CHECKS" -ForegroundColor Yellow
    exit 1
}