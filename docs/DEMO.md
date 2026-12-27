# Twiggy Genie — Demo recording guide

Suggested duration: 3–4 minutes. Adjust the length to the actual hackathon requirements.

## Before recording

- Start PostgreSQL, the backend, MCP server and frontend.
- Use a prepared demo account, an address in Pune, vegetarian preference and sample allergens.
- Ensure the cart is empty before the recording and the Gemini endpoint responds.
- Hide API keys, terminal environment variables, credentials and private addresses.
- Explain that all orders and payments are simulated.

| Time | Show on screen | Suggested narration |
| --- | --- | --- |
| 0:00–0:20 | Genie dashboard | “Twiggy Genie is an AI-powered food ordering assistant that turns natural-language requests into personalized discovery and secure, simulated food orders.” |
| 0:20–0:55 | Ask for vegetarian, spicy meals under ₹300 in Pune | “The agent calls MCP tools to retrieve real results from our supplied dataset, and the commerce API enforces the user's dietary profile and allergens.” |
| 0:55–1:15 | Food cards and tool activity | “We display the tool execution trace and structured food cards with price, rating and estimated delivery.” |
| 1:15–1:45 | Select a dish, add it to the cart, show the total | “The cart enforces compatible items, restaurant availability, and accurate pricing including delivery fees.” |
| 1:45–2:15 | Preview, confirm and place a simulated order | “The AI cannot manufacture approval. The user reviews a secure preview and explicitly authorizes placement. Confirmations expire, are tied to the cart snapshot, and cannot be reused.” |
| 2:15–3:15 | Track the order and show status updates | “Orders are tracked using server-sent events. This demonstration simulates the restaurant acceptance, preparation, dispatch and delivery stages.” |
| 3:15–3:45 | Show final history or previously cancelled order | “Customers can review order history and cancel eligible orders. Twiggy Genie combines conversational convenience with backend-enforced authorization and safety.” |

## Demo prompts

1. Find three spicy vegetarian dishes under Rs. 300 in Pune. Respect my dietary restrictions and allergens. Do not add anything yet.
2. Add two units of the dish I selected to my cart.
3. Show my cart and generate an order preview.

Use the actual checkout buttons to confirm and place the order. Do not try to get the model to approve on your behalf. If time is limited, show a previously delivered or cancelled order instead of waiting for the entire demonstration lifecycle, and say that it is a previous order.

## What to emphasize

- The model uses an MCP connection instead of inventing restaurant information.
- Backend checks are authoritative, even if the agent makes an incorrect suggestion.
- Approval, expiry, replay prevention and high-value additional approval protect the final order.
- Dataset-based filters do not guarantee real-world allergen safety.
- Group ordering and voice input are future work; do not claim they are implemented.

## Submission checklist

- [ ] Source repository contains README, safe environment templates, migrations, dataset (if its terms permit redistribution), tests and lockfiles.
- [ ] No real API keys, JWT secrets, passwords, local `.env` files or customer data in repository or recording.
- [ ] README setup commands match the actual migration workflow.
- [ ] Repository is accessible to judges as required.
- [ ] Demo video is uploaded with appropriate viewing permissions.
- [ ] Submission description matches implemented features.
