# Security Specification for EasyConnect

## Data Invariants
1. **User Ownership**: Users can only modify their own profiles.
2. **Product Control**: Only sellers can create/update/delete their products.
3. **Order Integrity**: Buyers can create orders. Status can only be updated by specific participants or terminal state locked.
4. **Chat Privacy**: Only participants of a chat can read/write messages.
5. **Role Integrity**: Users cannot change their own `role` after creation without admin intervention (though here we'll lock it for simplicity).
6. **Price & Stock**: Prices must be positive, stock cannot be negative.

## The Dirty Dozen Payloads

1. **Identity Spoofing**: Attempt to create a user profile with a different UID.
2. **Privilege Escalation**: Attempt to update `role` from `buyer` to `seller` (or vice versa) post-creation.
3. **Shadow Field Injection**: Adding an `isAdmin: true` field to a user profile.
4. **Product Hijacking**: User B attempting to update User A's product.
5. **Price Manipulation**: Updating a product price to a negative value.
6. **Orphaned Order**: Creating an order for a non-existent product.
7. **Order Status Fraud**: Buyer attempting to set their own order status to `completed` without seller confirmation (if logic requires seller).
8. **Unauthorized Peeking**: User C attempting to read messages in a chat between User A and User B.
9. **Message Impersonation**: User A sending a message in a chat and setting `senderId` to User B.
10. **ID Poisoning**: Using a 1MB string as a document ID.
11. **Timestamp Spoofing**: Setting a future `createdAt` date instead of `request.time`.
12. **Unbounded Array Attack**: Attempting to add 1000 items to a list in a single document (if we use arrays).

## Test Runner (Draft)
I will implement `firestore.rules` and verify against these logic leaks.
