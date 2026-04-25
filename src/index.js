const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Helper to load data
const getRawData = () => {
    const dataPath = path.join(__dirname, "data", "raw_data.json");
    return JSON.parse(fs.readFileSync(dataPath, "utf8"));
};

// --- Routes ---

/**
 * @route   GET /api/metrics
 * @desc    Get core productivity metrics
 */
app.get("/api/metrics", (req, res) => {
    try {
        const data = getRawData();
        
        // 1. Lead Time for Changes (PR merged - PR opened)
        const prs = data.pull_requests;
        const totalLeadTime = prs.reduce((acc, pr) => {
            const diff = new Date(pr.merged_at) - new Date(pr.opened_at);
            return acc + diff;
        }, 0);
        const avgLeadTime = (totalLeadTime / prs.length / (1000 * 60 * 60)).toFixed(1);

        // 2. Cycle Time (Issue completed - Issue started)
        const issues = data.jira_issues.filter(i => i.status === "Done" && i.started_at);
        const totalCycleTime = issues.reduce((acc, issue) => {
            const diff = new Date(issue.completed_at) - new Date(issue.started_at);
            return acc + diff;
        }, 0);
        const avgCycleTime = (totalCycleTime / issues.length / (1000 * 60 * 60 * 24)).toFixed(1);

        // 3. Bug Rate
        const bugRate = (data.bugs.length / issues.length).toFixed(2);

        // 4. Deployment Frequency
        const deploymentFrequency = data.deployments.length;

        // 5. PR Throughput
        const prThroughput = prs.length;

        res.status(200).json({
            leadTime: parseFloat(avgLeadTime),
            cycleTime: parseFloat(avgCycleTime),
            bugRate: parseFloat(bugRate),
            deploymentFrequency,
            prThroughput,
        });
    } catch (error) {
        res.status(500).json({ message: "Error calculating metrics", error: error.message });
    }
});

/**
 * @route   GET /api/insights
 * @desc    Get AI-driven insights based on metrics
 */
app.get("/api/insights", (req, res) => {
    try {
        const data = getRawData();
        const issues = data.jira_issues.filter(i => i.status === "Done");
        const bugRate = data.bugs.length / issues.length;
        
        let story = "Your delivery velocity is steady. PR throughput is healthy across the team.";
        let actions = ["Keep up the good momentum in code reviews."];

        if (bugRate > 0.15) {
            story = "Delivery is fast, but the quality is dipping. High bug rate indicates a need for more rigorous testing.";
            actions = [
                "Implement mandatory unit tests for new PRs",
                "Increase focus on integration testing during review phase",
                "Review the last 3 escaped bugs to find root cause patterns"
            ];
        }

        res.status(200).json({ story, actions });
    } catch (error) {
        res.status(500).json({ message: "Error generating insights", error: error.message });
    }
});

app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
