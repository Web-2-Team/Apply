const router = require("express").Router();

const { projectCreate } = require("../controllers/project/project-create");
const { projectReadAll, projectReadDetail } = require("../controllers/project/project-read");
const { projectUpdate } = require("../controllers/project/project-update");
const { projectDelete } = require("../controllers/project/project-delete");
const { projectApply } = require("../controllers/project/project-apply");
const { projectPass } = require("../controllers/project/project-pass");

router.post("/create", projectCreate)
router.get("/read", projectReadAll)
router.get("/read/:projectId", projectReadDetail)
router.put("/update/:projectId", projectUpdate)
router.delete("/delete/:projectId", projectDelete)
router.post("/apply/:projectId", projectApply)
router.patch("/pass/:projectId/:userId", projectPass)

module.exports = router;