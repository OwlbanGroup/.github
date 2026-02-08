// Middleware for tracking credit usage on AI endpoints

const { CreditBalance } = require('../models/credits');
const { deductCredits } = require('../routes/credits');
const { recordUsage } = require('../routes/billing');

// Credit costs for different services (in credits)
const SERVICE_COSTS = {
    'text-generation': 5,
    'image-generation': 20,
    'code-completion': 3,
    'sentiment-analysis': 2,
    'openai-chat': 10,
    'openai-image': 25,
    'google-vertex': 15,
    'azure-openai-chat': 10,
    'aws-sagemaker': 15,
    'rag-query': 12,
    'fine-tune': 50,
    'nvidia-inference': 20
};

// Calculate credits based on model and usage
function calculateCredits(service, requestData = {}) {
    let baseCost = SERVICE_COSTS[service] || 5;

    // Adjust cost based on parameters
    if (requestData.maxTokens) {
        baseCost += Math.ceil(requestData.maxTokens / 100);
    }

    if (requestData.imageSize === '1024x1024') {
        baseCost *= 1.5;
    } else if (requestData.imageSize === '1792x1024' || requestData.imageSize === '1024x1792') {
        baseCost *= 2;
    }

    return Math.ceil(baseCost);
}

// Middleware to check credit balance before processing
async function checkCredits(service) {
    return async (req, res, next) => {
        try {
            // Skip credit check if user is not authenticated
            if (!req.user || !req.user._id) {
                return next();
            }

            const userId = req.user._id || req.user.id;

            // Get user's credit balance
            const balance = await CreditBalance.findOne({ userId });

            // Calculate required credits
            const requiredCredits = calculateCredits(service, req.body);

            // Check if user has sufficient credits
            if (!balance || balance.balance < requiredCredits) {
                return res.status(402).json({
                    error: 'Insufficient credits',
                    required: requiredCredits,
                    available: balance?.balance || 0,
                    message: 'Please purchase more credits to continue using this service'
                });
            }

            // Store required credits in request for later deduction
            req.requiredCredits = requiredCredits;
            req.serviceName = service;

            next();
        } catch (error) {
            console.error('Credit check error:', error);
            // Don't block request if credit check fails, but log it
            next();
        }
    };
}

// Middleware to deduct credits after successful request
async function deductCreditsAfterSuccess(req, res, next) {
    const originalJson = res.json.bind(res);

    res.json = async function(data) {
        // Only deduct credits if request was successful (200-299 status)
        if (res.statusCode >= 200 && res.statusCode < 300 && req.requiredCredits && req.user) {
            try {
                const userId = req.user._id || req.user.id;
                const startTime = req.startTime || Date.now();
                const duration = Date.now() - startTime;

                // Deduct credits
                await deductCredits(
                    userId,
                    req.requiredCredits,
                    `AI service usage: ${req.serviceName}`,
                    {
                        service: req.serviceName,
                        endpoint: req.path,
                        model: req.body?.model || 'default'
                    }
                );

                // Record usage for billing
                await recordUsage(
                    userId,
                    req.serviceName,
                    req.requiredCredits,
                    {
                        endpoint: req.path,
                        model: req.body?.model || 'default',
                        duration: duration,
                        inputTokens: data?.usage?.input_tokens,
                        outputTokens: data?.usage?.output_tokens,
                        parameters: {
                            maxTokens: req.body?.maxTokens,
                            temperature: req.body?.temperature
                        }
                    }
                );

                // Add credit info to response
                if (typeof data === 'object') {
                    data._credits = {
                        used: req.requiredCredits,
                        remaining: (await CreditBalance.findOne({ userId }))?.balance || 0
                    };
                }
            } catch (error) {
                console.error('Failed to deduct credits:', error);
                // Don't block response if credit deduction fails
            }
        }

        return originalJson(data);
    };

    next();
}

// Middleware to track request start time
function trackRequestTime(req, res, next) {
    req.startTime = Date.now();
    next();
}

// Combined middleware for AI endpoints
function protectWithCredits(service) {
    return [
        trackRequestTime,
        checkCredits(service),
        deductCreditsAfterSuccess
    ];
}

module.exports = {
    checkCredits,
    deductCreditsAfterSuccess,
    trackRequestTime,
    protectWithCredits,
    calculateCredits,
    SERVICE_COSTS
};
