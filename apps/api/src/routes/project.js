const router = require("express").Router();
const { requireAccount } = require("../middlewares/auth/require-account");

const { projectCreate } = require("../controllers/project/project-create");
const { projectReadAll, projectReadDetail } = require("../controllers/project/project-read");
const { projectUpdate } = require("../controllers/project/project-update");
const { projectDelete } = require("../controllers/project/project-delete");
const { projectApply } = require("../controllers/project/project-apply");
const { projectPass } = require("../controllers/project/project-pass");

router.post("/create", requireAccount, projectCreate)
router.get("/read", projectReadAll)
router.get("/read/:projectId", projectReadDetail)
router.put("/update/:projectId", requireAccount, projectUpdate)
router.delete("/delete/:projectId", requireAccount, projectDelete)
router.post("/apply/:projectId", requireAccount, projectApply)
router.patch("/pass/:projectId/:userId", requireAccount, projectPass)

module.exports = router;