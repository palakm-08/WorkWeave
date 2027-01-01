const router = require('express').Router();
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const authenticateToken = require('../middleware/authMiddleware');
const User = require('../models/User');
const mongoose = require('mongoose');
 
const validateGroup = (req, res, next) =>{
    const{group_name, description} = req.body;

    if(!group_name || !description){
        return res.status(400).json({message : 'Group Name and description are required'});
    }

    if(typeof group_name !== 'string' || typeof description !== 'string'){
        return res.status(400).json({message : 'Group Name and description must be string'});
    }

    const cleanGroupName = group_name.trim();
    const cleanDescription = description.trim();

    if(cleanGroupName.length < 3 || cleanGroupName.length > 30){
        return res.status(400).json({message : 'Group Name must be between 3 and 30 characters'});
    }

    if(cleanDescription.length < 3 || cleanDescription.length > 100){
        return res.status(400).json({message : 'Group description must be between 3 and 100 characters'});
    }

    req.body.group_name = cleanGroupName;
    req.body.description  = cleanDescription;

    next();
}

router.post('/groupInfo', authenticateToken, validateGroup, async(req, res) => {
    const session = await mongoose.startSession();
    let newGroup;

    try{
        const {group_name, description} = req.body;

        await session.withTransaction(async() => {

    const group = await Group.findOne({
        $and : [
            {group_name : group_name},
            {created_by : req.user.id}
        ]
    }).session(session);

    if(group){
        const error = new Error('A user cannot create same name groups');
        error.status = 409;
        throw error;
    }

     newGroup = new Group({
        group_name : group_name,
        description : description,
        created_by : req.user.id
        })

    await newGroup.save({session});

    await GroupMember.create([{
        group : newGroup._id,
        user : req.user.id,
        role : 'admin'
    }], {session});

});
    return res.status(201).json({
        message : 'Group created successfully',
        group : {
            id : newGroup._id,
            group_name : newGroup.group_name,
            description : newGroup.description
        }
    })
    } catch(err){
        if(err.code === 11000){
            return res.status(409).json({
                message: 'You already have a group with this name'
            });
        }
        if(err.status === 409){
            return res.status(409).json({
                message : err.message
            });
        }

        return res.status(500).json({message : 'Internal server error'});

    }finally{
        await session.endSession();
    }
});

router.get('/viewGroup', authenticateToken, async(req, res) => {
    try{
        const groups = await Group.find({created_by : req.user.id});

        if(groups.length === 0){
            return res.status(404).json({message : 'No groups found.'});
        }

        return res.status(200).json({
            message : 'Group Information retrieved successfully',
            groups
        });
    }catch (err){
        return res.status(500).json({message : 'Internal Server Error'});
    }
});

router.get('/viewGroup/:id', authenticateToken, async(req, res) => {
    try{
        const {id} = req.params;
        const group = await Group.findById(req.params.id);

        if(!group){
            return res.status(404).json({message : 'Group not found'});
        }

        const isMember = await GroupMember.findOne({
            $and : [
                {group : id},
                {user : req.user.id}
            ]
        });

         if(!isMember){
            return res.status(403).json({message : 'You are not a member of this group'});
        }

        const members = await GroupMember.find({group : id}).populate('user', 'username user_email');

        return res.status(200).json({
            message : 'Group Information Retrived Successfully',
            group : {
                id : group._id,
                groupName : group.group_name,
                description : group.description,
                members : members,
                memberCount : members.length
            }
        }); 
    }catch(err) {
        return res.status(500).json({
            message: 'Internal server error'
        });
    }
});

router.patch('/updateGroup/:id', authenticateToken, async(req, res) => {
    try{
    const{group_name, description} = req.body;

    const allowedFields = ['group_name', 'description']

    const invalidFields = Object.keys(req.body).filter(field => !allowedFields.includes(field));

    if(invalidFields.length > 0){
        return res.status(400).json({message : 'Invalid fields in request body ',invalidFields});
    }

    if(group_name === undefined && description === undefined){
        return res.status(400).json({message : 'Atleast one field must be provided for update'});
    }

    if((group_name !== undefined && typeof group_name !== 'string') ||
    (description !== undefined && typeof description !== 'string')
    ){
        return res.status(400).json({message : 'Invalid data type for one or more field'});
    }

    if(group_name !== undefined){
        const cleanGroupName = group_name.trim();

        if(cleanGroupName.length < 3 || cleanGroupName.length > 30){
            return res.status(400).json({message : 'Group name must be between 5 and 30 characters long'});
        }

        req.body.group_name = cleanGroupName;
    }

    if(description !== undefined){
        const cleanDescription = description.trim();

        if(cleanDescription.length < 3 || cleanDescription.length > 100){
            return res.status(400).json({message : 'Group description must be between 5 and 100 characters long'});
        }

        req.body.description = cleanDescription;
    }

    const group = await Group.findById(req.params.id);
    const membership = await GroupMember.findOne({
        group : req.params.id,
        user : req.user.id
    });

    if(!group){
        return res.status(404).json({message : 'Group not found'});
    }

    if(!membership || membership.role !== 'admin'){
        return res.status(403).json({message : 'Only group admin can update group information'});
    }

    if(membership.role === 'admin' && group_name !== undefined){
        group.group_name = req.body.group_name;
    }

    if(membership.role === 'admin' && description !== undefined){
        group.description = req.body.description;
    }

    await group.save();

    return res.status(200).json({
        message : 'Group info updated successfully',
        group : {
            id : group._id,
            group_name : group.group_name,
            description : group.description
        }
    });

}catch (err){
    if(err.code === 11000){
    return res.status(409).json({
        message: 'Group name already exists'
    });
}
    return res.status(500).json({message : 'Internal server error'});
}
});

router.post('/addMember/:groupId/:userId', authenticateToken, async(req, res) => {
    try{
        const group = await Group.findById(req.params.groupId);
        const user = await User.findById(req.params.userId);

        if(!group){
            return res.status(404).json({message : 'Group not found'});
        }

        if(!user){
            return res.status(404).json({message : 'User not found'});
        }

        const membership = await GroupMember.findOne({
        $and : [
            {group : req.params.groupId},
            {user : req.user.id}
        ]
    });

    if(!membership || membership.role !== 'admin'){
        return res.status(403).json({message : 'Only admin can add a group member.'})
    }

    const isMember = await GroupMember.findOne({
        $and : [
            {group : req.params.groupId},
            {user : req.params.userId}
        ]
    });

    if(isMember){
        return res.status(409).json({message : 'User is already a member of this group'});
    }

    const groupMember = new GroupMember({
        group,
        user,
        role : 'member'
    })

    await groupMember.save();

    return res.status(201).json({
        message : 'User added successfully',
        memberInfo :{
            groupId : groupMember.group,
            userId : groupMember.user,
            role : groupMember.role
        }
    });


}catch (err){
    if(err.code === 11000){
        return res.status(409).json({message : 'User is already a member of this group'});
    }
    return res.status(500).json({message : 'Internal server error'});
}
});

router.delete('/deleteMember/:groupId/:userId', authenticateToken, async(req, res) => {
    try{
        const group = await Group.findById(req.params.groupId);
        const user = await User.findById(req.params.userId);

        if(!user){
            return res.status(404).json({message : 'User not found'});
        }

        if(!group){
            return res.status(404).json({message : 'Group not found'});
        }

        const membership = await GroupMember.findOne({
            $and : [
                {group : req.params.groupId},
                {user : req.user.id}
            ]
        });

        if(!membership || membership.role !== 'admin'){
            return res.status(403).json({message : 'only admin can delete a group member'});
        }

        if(req.params.userId === req.user.id){
            return res.status(400).json({message : 'You cannot remove yourself from the group'});
        }

        const isMember = await GroupMember.deleteOne({
            $and : [
                {group : req.params.groupId},
                {user : req.params.userId}
            ]
        });

        if(isMember.deletedCount === 0){
            return res.status(400).json({message : 'Not a member of this group'});
        }

        return res.status(200).json({
            message : 'User removed from group successfully',
            members : {
                group : group._id,
                user : user._id
            }
        });
    }catch (err){
        return res.status(500).json({message : 'Internal server error'});
    }
});

router.delete('/deleteGroup/:id', authenticateToken, async(req, res) => {
    let membership, group, session;
    try{
        session = await mongoose.startSession();
        await session.withTransaction(async() => {
        group = await Group.findById(req.params.id).session(session);

        if(!group){
            const error = new Error('Group not found');
            error.status = 404;
            throw error;
        }

        membership = await GroupMember.findOne({
            $and : [
                {group : req.params.id},
                {user : req.user.id}
            ]
        }).session(session);

        if(!membership){
            const error = new Error('You are not a member of this group');
            error.status = 403;
            throw error;
        }

        if(membership.role !== 'admin'){
            const error = new Error('Only group admin can delete the group');
            error.status = 403;
            throw error;
        }

        await GroupMember.deleteMany({group : req.params.id}).session(session);

        await Group.findByIdAndDelete(req.params.id).session(session);

    });
        return res.status(200).json({
            message : 'Group deleted successfully',
            group : {
                id : group._id,
                group_name : group.group_name,
                created_by : group.created_by
            }
        });
    }catch (err){
        if(err.status === 404){
            return res.status(404).json({message : err.message});
        }
        if(err.status === 403){
            return res.status(403).json({message : err.message})
        }
        return res.status(500).json({message : 'Internal server error'});
    }finally{
        if(session){
            await session.endSession();
        }
    }
});